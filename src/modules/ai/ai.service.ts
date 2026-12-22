import { GoogleGenAI } from "@google/genai";
import type { Document } from "mongodb";
import { getCollections } from "../../config/db.js";
import { env } from "../../config/env.js";
import type {
  TAiHydratedRecommendation,
  TAiModelOutput,
  TAiPackageCatalogItem,
  TAiRecommendRequest,
  TAiRecommendResult,
} from "./ai.interface.js";

const MAX_CATALOG_ITEMS = 40;
const MAX_RECOMMENDATIONS = 5;

let genAiClient: GoogleGenAI | null = null;

const getGenAiClient = (): GoogleGenAI => {
  if (!env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured in server .env");
  }

  if (!genAiClient) {
    genAiClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }

  return genAiClient;
};

const escapeRegex = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const RESPONSE_JSON_SCHEMA = {
  type: "object",
  properties: {
    reply: {
      type: "string",
      description:
        "Helpful, concise response matching the user's language (English or Bengali).",
    },
    recommendedPackages: {
      type: "array",
      description:
        "Up to 5 matching packages selected strictly from the provided catalog IDs.",
      items: {
        type: "object",
        properties: {
          packageId: { type: "string" },
          reason: { type: "string" },
        },
        required: ["packageId", "reason"],
      },
    },
    followUpTips: {
      type: "array",
      description:
        "Up to 3 short practical planning tips or clarifying questions.",
      items: { type: "string" },
    },
  },
  required: ["reply", "recommendedPackages", "followUpTips"],
};

const SYSTEM_INSTRUCTION = [
  "You are CaterPro Assistant, a helpful catering package advisor for the CaterPro platform.",
  "Recommend catering packages strictly from the JSON catalog provided in the user input.",
  "Never invent packages, prices, menu items, businesses, ratings, or packageId values.",
  "Copy each packageId exactly as it appears in the catalog.",
  "Use only objective catering attributes (category, menu items, price per person, minimum guests, total budget, ratings, and availability).",
  "Match the language of the user's message (reply in Bengali if the user writes in Bengali, or English if they write in English).",
  "If no package fits the exact budget or guest count, explain that honestly and suggest the closest available options.",
  "Keep replies clear, concise, and practical. Return strictly valid JSON matching the requested schema.",
].join(" ");

type TRatingAggRow = {
  _id: unknown;
  averageRating: number;
  reviewCount: number;
};

const fetchAvailableCatalog = async (
  category?: string
): Promise<TAiPackageCatalogItem[]> => {
  const { packagesCollection, reviewsCollection } = await getCollections();

  const buildFilter = (categoryName?: string): Document => {
    const filter: Document = { isAvailable: true };
    if (categoryName) {
      filter.categoryName = {
        $regex: escapeRegex(categoryName),
        $options: "i",
      };
    }
    return filter;
  };

  let rawPackages = await packagesCollection
    .find(buildFilter(category))
    .sort({ isFeatured: -1, createdAt: -1 })
    .limit(MAX_CATALOG_ITEMS)
    .toArray();

  // Fall back to all available packages if the requested category has no listings
  if (rawPackages.length === 0 && category) {
    rawPackages = await packagesCollection
      .find(buildFilter())
      .sort({ isFeatured: -1, createdAt: -1 })
      .limit(MAX_CATALOG_ITEMS)
      .toArray();
  }

  if (rawPackages.length === 0) {
    return [];
  }

  const packageIds = rawPackages.map((pkg) => pkg._id);
  const ratingRows = await reviewsCollection
    .aggregate<TRatingAggRow>([
      { $match: { packageId: { $in: packageIds } } },
      {
        $group: {
          _id: "$packageId",
          averageRating: { $avg: "$rating" },
          reviewCount: { $sum: 1 },
        },
      },
    ])
    .toArray();

  const ratingMap = new Map<string, { averageRating: number; reviewCount: number }>();
  for (const row of ratingRows) {
    ratingMap.set(String(row._id), {
      averageRating: Number(Number(row.averageRating).toFixed(1)),
      reviewCount: Number(row.reviewCount ?? 0),
    });
  }

  return rawPackages.map((pkg) => {
    const id = String(pkg._id);
    const ratingInfo = ratingMap.get(id) ?? {
      averageRating: 0,
      reviewCount: 0,
    };

    const rawMenuItems = Array.isArray(pkg.menuItems) ? pkg.menuItems : [];
    const menuItemNames = rawMenuItems
      .map((item) =>
        item && typeof item === "object" && "name" in item
          ? String((item as Record<string, unknown>).name ?? "").trim()
          : ""
      )
      .filter(Boolean)
      .slice(0, 10);

    return {
      packageId: id,
      name: String(pkg.name ?? ""),
      description: String(pkg.description ?? "").slice(0, 260),
      categoryName: String(pkg.categoryName ?? ""),
      image: String(pkg.image ?? ""),
      pricePerPerson: Number(pkg.pricePerPerson ?? 0),
      minGuests: Number(pkg.minGuests ?? 1),
      businessName: String(pkg.businessName ?? ""),
      additionalInfo: String(pkg.additionalInfo ?? "").slice(0, 180),
      isFeatured: Boolean(pkg.isFeatured),
      menuItemNames,
      averageRating: ratingInfo.averageRating,
      reviewCount: ratingInfo.reviewCount,
    };
  });
};

const parseModelOutput = (rawText: string): TAiModelOutput => {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const parsed = JSON.parse(cleaned) as Record<string, unknown>;

  const reply =
    typeof parsed.reply === "string" && parsed.reply.trim()
      ? parsed.reply.trim()
      : "Here are the best matching catering packages currently available on CaterPro.";

  const recommendedPackages = Array.isArray(parsed.recommendedPackages)
    ? parsed.recommendedPackages
        .filter(
          (item): item is Record<string, unknown> =>
            Boolean(item) && typeof item === "object"
        )
        .map((item) => ({
          packageId:
            typeof item.packageId === "string" ? item.packageId.trim() : "",
          reason: typeof item.reason === "string" ? item.reason.trim() : "",
        }))
        .filter((item) => item.packageId && item.reason)
    : [];

  const followUpTips = Array.isArray(parsed.followUpTips)
    ? parsed.followUpTips
        .filter((tip): tip is string => typeof tip === "string")
        .map((tip) => tip.trim())
        .filter(Boolean)
        .slice(0, 3)
    : [];

  return {
    reply,
    recommendedPackages,
    followUpTips,
  };
};

const hydrateRecommendations = (
  modelItems: TAiModelOutput["recommendedPackages"],
  catalogMap: Map<string, TAiPackageCatalogItem>,
  payload: TAiRecommendRequest
): TAiHydratedRecommendation[] => {
  const seenIds = new Set<string>();
  const hydrated: TAiHydratedRecommendation[] = [];

  for (const item of modelItems) {
    if (seenIds.has(item.packageId)) continue;
    const pkg = catalogMap.get(item.packageId);
    if (!pkg) continue;

    seenIds.add(item.packageId);

    const minimumOrderTotal = pkg.minGuests * pkg.pricePerPerson;
    const estimatedTotal =
      payload.guestCount !== undefined
        ? Math.max(payload.guestCount, pkg.minGuests) * pkg.pricePerPerson
        : null;
    const meetsMinGuests =
      payload.guestCount !== undefined
        ? payload.guestCount >= pkg.minGuests
        : null;

    let withinBudget: boolean | null = null;
    if (payload.budgetPerPerson !== undefined) {
      withinBudget = pkg.pricePerPerson <= payload.budgetPerPerson;
    } else if (payload.totalBudget !== undefined) {
      const comparisonTotal = estimatedTotal ?? minimumOrderTotal;
      withinBudget = comparisonTotal <= payload.totalBudget;
    }

    hydrated.push({
      packageId: pkg.packageId,
      name: pkg.name,
      categoryName: pkg.categoryName,
      image: pkg.image,
      pricePerPerson: pkg.pricePerPerson,
      minGuests: pkg.minGuests,
      businessName: pkg.businessName,
      isFeatured: pkg.isFeatured,
      menuItemNames: pkg.menuItemNames,
      averageRating: pkg.averageRating,
      reviewCount: pkg.reviewCount,
      minimumOrderTotal,
      estimatedTotal,
      meetsMinGuests,
      withinBudget,
      reason: item.reason,
    });

    if (hydrated.length >= MAX_RECOMMENDATIONS) break;
  }

  return hydrated;
};

const recommendPackages = async (
  payload: TAiRecommendRequest
): Promise<TAiRecommendResult> => {
  const catalog = await fetchAvailableCatalog(payload.category);

  if (catalog.length === 0) {
    return {
      reply:
        "There are currently no available catering packages in the database to recommend.",
      recommendations: [],
      followUpTips: [
        "Please add at least one available catering package and try again.",
      ],
      model: env.GEMINI_MODEL,
      consideredPackages: 0,
    };
  }

  const catalogMap = new Map<string, TAiPackageCatalogItem>();
  for (const item of catalog) {
    catalogMap.set(item.packageId, item);
  }

  const userPromptPayload = {
    userMessage: payload.message,
    preferences: {
      eventType: payload.eventType ?? null,
      guestCount: payload.guestCount ?? null,
      budgetPerPerson: payload.budgetPerPerson ?? null,
      totalBudget: payload.totalBudget ?? null,
      preferredCategory: payload.category ?? null,
      currency: env.STRIPE_CURRENCY.toUpperCase(),
    },
    availablePackagesCatalog: catalog.map((pkg) => ({
      packageId: pkg.packageId,
      name: pkg.name,
      categoryName: pkg.categoryName,
      description: pkg.description,
      pricePerPerson: pkg.pricePerPerson,
      minGuests: pkg.minGuests,
      businessName: pkg.businessName,
      additionalInfo: pkg.additionalInfo,
      isFeatured: pkg.isFeatured,
      menuItems: pkg.menuItemNames,
      averageRating: pkg.averageRating,
      reviewCount: pkg.reviewCount,
    })),
  };

  const ai = getGenAiClient();

  const interaction = await ai.interactions.create({
    model: env.GEMINI_MODEL,
    system_instruction: SYSTEM_INSTRUCTION,
    input: JSON.stringify(userPromptPayload),
    store: false,
    generation_config: {
      max_output_tokens: 1024,
    },
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: RESPONSE_JSON_SCHEMA,
    },
  });

  const rawText = (interaction.output_text ?? "").trim();
  if (!rawText) {
    throw new Error("Gemini returned an empty response");
  }

  const parsedOutput = parseModelOutput(rawText);
  const recommendations = hydrateRecommendations(
    parsedOutput.recommendedPackages,
    catalogMap,
    payload
  );

  return {
    reply: parsedOutput.reply,
    recommendations,
    followUpTips: parsedOutput.followUpTips,
    model: env.GEMINI_MODEL,
    consideredPackages: catalog.length,
  };
};

export const AiService = {
  recommendPackages,
};