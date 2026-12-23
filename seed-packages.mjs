import "dotenv/config";
import { MongoClient } from "mongodb";

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.DB_NAME || "caterpro";
const MANAGER_EMAIL = "manager@gmail.com";
const BUSINESS_NAME = "Shahi Caterers BD";

if (!MONGODB_URI) {
  console.error("Missing MONGODB_URI in .env");
  process.exit(1);
}

const IMAGES = {
  biryani:
    "https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=1000&auto=format&fit=crop&q=80",
  buffet:
    "https://images.unsplash.com/photo-1555244162-803834f70033?w=1000&auto=format&fit=crop&q=80",
  curry:
    "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=1000&auto=format&fit=crop&q=80",
  bowl:
    "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=1000&auto=format&fit=crop&q=80",
  salad:
    "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=1000&auto=format&fit=crop&q=80",
  cake:
    "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=1000&auto=format&fit=crop&q=80",
  pizza:
    "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=1000&auto=format&fit=crop&q=80",
  bbqSkewer:
    "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=1000&auto=format&fit=crop&q=80",
  bbqRibs:
    "https://images.unsplash.com/photo-1544025162-d76694265947?w=1000&auto=format&fit=crop&q=80",
  grillPlatter:
    "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1000&auto=format&fit=crop&q=80",
  dessertFruit:
    "https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=1000&auto=format&fit=crop&q=80",
  dessertBerry:
    "https://images.unsplash.com/photo-1488477181946-6428a0291777?w=1000&auto=format&fit=crop&q=80",
};

const SEED_CATEGORIES = [
  {
    name: "Wedding Catering",
    description:
      "Grand reception, Holud, and Nikah spreads featuring traditional Kacchi, roasts, and desserts.",
    image: IMAGES.biryani,
  },
  {
    name: "Corporate Catering",
    description:
      "Punctual lunch boxes, boardroom meals, and full-day summit buffets for teams and conferences.",
    image: IMAGES.buffet,
  },
  {
    name: "Birthday & Private Parties",
    description:
      "Crowd-pleasing snack bars, pizzas, cakes, and family feast menus for home and hall celebrations.",
    image: IMAGES.cake,
  },
  {
    name: "BBQ & Outdoor Feast",
    description:
      "Live charcoal grills, smoky kebabs, and mixed grill platters ideal for rooftop and garden nights.",
    image: IMAGES.bbqSkewer,
  },
  {
    name: "Dessert & Tea Service",
    description:
      "Curated sweet tables, fruit tarts, and evening hi-tea setups for receptions and office socials.",
    image: IMAGES.dessertBerry,
  },
  {
    name: "Traditional Bengali & Iftar",
    description:
      "Authentic Old Dhaka biryanis, rich curries, and festive seasonal menus served fresh.",
    image: IMAGES.curry,
  },
];

const SEED_PACKAGES = [
  {
    name: "Royal Wedding Feast",
    categoryName: "Wedding Catering",
    description:
      "Traditional Kacchi and premium dessert spread designed for grand wedding receptions.",
    image: IMAGES.biryani,
    images: [IMAGES.biryani, IMAGES.buffet],
    pricePerPerson: 850,
    minGuests: 100,
    isFeatured: true,
    isAvailable: true,
    additionalInfo:
      "Includes chafing dishes, uniformed serving staff, and setup 2 hours before the event.",
    menuItems: [
      {
        id: "rwf-1",
        name: "Mutton Kacchi Biryani",
        description: "Slow-cooked basmati rice layered with marinated mutton and potatoes.",
        category: "Main Course",
        image: IMAGES.biryani,
      },
      {
        id: "rwf-2",
        name: "Chicken Roast",
        description: "Rich Bengali-style spiced chicken roast garnished with beresta.",
        category: "Main Course",
        image: IMAGES.curry,
      },
      {
        id: "rwf-3",
        name: "Shahi Jorda & Borhani",
        description: "Classic saffron sweet rice served alongside chilled spiced borhani.",
        category: "Dessert & Drink",
        image: IMAGES.dessertFruit,
      },
    ],
  },
  {
    name: "Grand Holud & Reception Buffet",
    categoryName: "Wedding Catering",
    description:
      "Multi-station buffet curated for Gaye Holud nights and full-scale wedding receptions.",
    image: IMAGES.buffet,
    images: [IMAGES.buffet, IMAGES.curry],
    pricePerPerson: 1250,
    minGuests: 120,
    isFeatured: true,
    isAvailable: true,
    additionalInfo:
      "Live fuchka/chotpoti counter available as an add-on. Full linen table setup included.",
    menuItems: [
      {
        id: "ghr-1",
        name: "Beef Tehari & Polao",
        description: "Fragrant chinigura rice paired with spiced slow-braised beef.",
        category: "Main Course",
        image: IMAGES.biryani,
      },
      {
        id: "ghr-2",
        name: "Live Salad & Raita Bar",
        description: "Fresh seasonal salads, chutneys, and minted yogurt dips.",
        category: "Sides",
        image: IMAGES.salad,
      },
      {
        id: "ghr-3",
        name: "Assorted Dessert Station",
        description: "Firni bowls, fruit trifles, and gulab jamun.",
        category: "Dessert",
        image: IMAGES.dessertBerry,
      },
    ],
  },
  {
    name: "Intimate Nikah Dinner Package",
    categoryName: "Wedding Catering",
    description:
      "Elegant family-style dining menu tailored for cozy Nikah ceremonies and Akht dinners.",
    image: IMAGES.curry,
    images: [IMAGES.curry, IMAGES.biryani],
    pricePerPerson: 680,
    minGuests: 50,
    isFeatured: false,
    isAvailable: true,
    additionalInfo:
      "Served in warm porcelain or premium chafing sets. Customizable spice levels.",
    menuItems: [
      {
        id: "ind-1",
        name: "Shahi Morog Polao",
        description: "Aromatic ghee polao cooked with tender whole-spice chicken.",
        category: "Main Course",
        image: IMAGES.biryani,
      },
      {
        id: "ind-2",
        name: "Beef Rezala",
        description: "Creamy cashew and white-pepper braised beef curry.",
        category: "Main Course",
        image: IMAGES.curry,
      },
      {
        id: "ind-3",
        name: "Kheer & Dates",
        description: "Chilled rice kheer topped with pistachio slivers.",
        category: "Dessert",
        image: IMAGES.dessertFruit,
      },
    ],
  },
  {
    name: "Executive Boardroom Lunch Box",
    categoryName: "Corporate Catering",
    description:
      "Balanced individual meal boxes built for client meetings, workshops, and office lunches.",
    image: IMAGES.bowl,
    images: [IMAGES.bowl, IMAGES.salad],
    pricePerPerson: 420,
    minGuests: 20,
    isFeatured: true,
    isAvailable: true,
    additionalInfo:
      "Individually sealed eco-friendly boxes with cutlery, napkins, and bottled water.",
    menuItems: [
      {
        id: "ebl-1",
        name: "Herb Grilled Chicken Bowl",
        description: "Seasoned chicken breast with jeera rice and roasted vegetables.",
        category: "Main Course",
        image: IMAGES.bowl,
      },
      {
        id: "ebl-2",
        name: "Garden Crunch Salad",
        description: "Crisp greens, cherry tomatoes, cucumber, and lemon dressing.",
        category: "Salad",
        image: IMAGES.salad,
      },
      {
        id: "ebl-3",
        name: "Fruit Yogurt Cup",
        description: "Light chilled dessert cup ideal for midday focus.",
        category: "Dessert",
        image: IMAGES.dessertBerry,
      },
    ],
  },
  {
    name: "Annual Summit Full-Day Buffet",
    categoryName: "Corporate Catering",
    description:
      "Morning tea break, hot corporate buffet lunch, and afternoon refreshments for conferences.",
    image: IMAGES.buffet,
    images: [IMAGES.buffet, IMAGES.bowl],
    pricePerPerson: 950,
    minGuests: 80,
    isFeatured: false,
    isAvailable: true,
    additionalInfo:
      "Dedicated on-site coordinator and timed refreshment service between sessions.",
    menuItems: [
      {
        id: "asf-1",
        name: "Continental & Desi Buffet",
        description: "Fried rice, pepper chicken, butter dal, and seasonal greens.",
        category: "Main Course",
        image: IMAGES.buffet,
      },
      {
        id: "asf-2",
        name: "Healthy Grain & Salad Spread",
        description: "Fresh coleslaw, chickpea salad, and roasted veggies.",
        category: "Salad",
        image: IMAGES.salad,
      },
      {
        id: "asf-3",
        name: "Mini Pastries & Coffee",
        description: "Brewed tea/coffee station with assorted bites.",
        category: "Refreshments",
        image: IMAGES.dessertFruit,
      },
    ],
  },
  {
    name: "Kids & Family Birthday Bash",
    categoryName: "Birthday & Private Parties",
    description:
      "Fun, colorful celebration menu featuring party snacks, comfort mains, and birthday cake options.",
    image: IMAGES.cake,
    images: [IMAGES.cake, IMAGES.pizza],
    pricePerPerson: 550,
    minGuests: 30,
    isFeatured: true,
    isAvailable: true,
    additionalInfo:
      "Custom cake message available upon request 48 hours prior to event date.",
    menuItems: [
      {
        id: "kfb-1",
        name: "Mini Sliders & Nuggets",
        description: "Crispy chicken bites and soft brioche sliders.",
        category: "Snacks",
        image: IMAGES.pizza,
      },
      {
        id: "kfb-2",
        name: "Creamy Pasta & Fried Rice",
        description: "Mild kid-friendly baked pasta paired with egg fried rice.",
        category: "Main Course",
        image: IMAGES.bowl,
      },
      {
        id: "kfb-3",
        name: "Signature Celebration Cake",
        description: "Layered chocolate sponge or vanilla berry birthday cake.",
        category: "Dessert",
        image: IMAGES.cake,
      },
    ],
  },
  {
    name: "Pizza & Artisan Finger Food Night",
    categoryName: "Birthday & Private Parties",
    description:
      "Casual house-party spread loaded with wood-fired style pizzas, dips, and shareable bites.",
    image: IMAGES.pizza,
    images: [IMAGES.pizza, IMAGES.salad],
    pricePerPerson: 620,
    minGuests: 25,
    isFeatured: false,
    isAvailable: true,
    additionalInfo:
      "Served hot in insulated carriers with garlic mayo, chili flakes, and herb dips.",
    menuItems: [
      {
        id: "paf-1",
        name: "Assorted Stone-Baked Pizzas",
        description: "BBQ chicken, pepperoni, and margherita cheese slices.",
        category: "Main Course",
        image: IMAGES.pizza,
      },
      {
        id: "paf-2",
        name: "Mediterranean Salad Bowl",
        description: "Fresh greens with olives, feta-style cubes, and vinaigrette.",
        category: "Salad",
        image: IMAGES.salad,
      },
      {
        id: "paf-3",
        name: "Chocolate Slice & Mocktail",
        description: "Fudge dessert bites with chilled mint lemonade.",
        category: "Dessert & Drink",
        image: IMAGES.cake,
      },
    ],
  },
  {
    name: "Rooftop Charcoal BBQ Platter",
    categoryName: "BBQ & Outdoor Feast",
    description:
      "Smoky live-charcoal skewers, garlic naan, and spicy chutneys crafted for winter rooftop evenings.",
    image: IMAGES.bbqSkewer,
    images: [IMAGES.bbqSkewer, IMAGES.grillPlatter],
    pricePerPerson: 780,
    minGuests: 40,
    isFeatured: true,
    isAvailable: true,
    additionalInfo:
      "Includes portable charcoal grill setup and live grill chef on site.",
    menuItems: [
      {
        id: "rcb-1",
        name: "Chicken Tikka & Beef Sheekh",
        description: "Smoked skewers brushed with butter and house spice blend.",
        category: "Grill",
        image: IMAGES.bbqSkewer,
      },
      {
        id: "rcb-2",
        name: "Butter Naan & Luchi",
        description: "Soft flatbreads kept warm in insulated hampers.",
        category: "Bread",
        image: IMAGES.grillPlatter,
      },
      {
        id: "rcb-3",
        name: "Mint & Tamarind Dip Trio",
        description: "Cooling raita paired with tangy green and tamarind chutneys.",
        category: "Sides",
        image: IMAGES.salad,
      },
    ],
  },
  {
    name: "Premium Mixed Grill Gala",
    categoryName: "BBQ & Outdoor Feast",
    description:
      "Hearty steak-house and kebab combination platter suited for grand outdoor dinners and reunions.",
    image: IMAGES.bbqRibs,
    images: [IMAGES.bbqRibs, IMAGES.grillPlatter],
    pricePerPerson: 1100,
    minGuests: 60,
    isFeatured: false,
    isAvailable: true,
    additionalInfo:
      "Optional charcoal smoke live counter. Requires ventilated outdoor or rooftop space.",
    menuItems: [
      {
        id: "pmg-1",
        name: "Slow-Glazed BBQ Platter",
        description: "Tender smoky ribs and charred cuts glazed in tangy BBQ sauce.",
        category: "Main Grill",
        image: IMAGES.bbqRibs,
      },
      {
        id: "pmg-2",
        name: "Assorted Kebab Medley",
        description: "Lamb kofta, malai boti, and grilled chicken wings.",
        category: "Grill",
        image: IMAGES.grillPlatter,
      },
      {
        id: "pmg-3",
        name: "Fresh Slaw & Roasted Veggies",
        description: "Crunchy side slaw balanced with herbed grilled vegetables.",
        category: "Sides",
        image: IMAGES.salad,
      },
    ],
  },
  {
    name: "Artisan Dessert & Sweet Table",
    categoryName: "Dessert & Tea Service",
    description:
      "Display-ready dessert counter packed with fruit bowls, layered pastries, and sweet bites.",
    image: IMAGES.dessertFruit,
    images: [IMAGES.dessertFruit, IMAGES.dessertBerry],
    pricePerPerson: 380,
    minGuests: 35,
    isFeatured: true,
    isAvailable: true,
    additionalInfo:
      "Tiered acrylic and ceramic display stands included on a returnable basis.",
    menuItems: [
      {
        id: "ads-1",
        name: "Fruit Cream Trifles",
        description: "Fresh seasonal fruits layered with whipped cream and honey.",
        category: "Dessert",
        image: IMAGES.dessertFruit,
      },
      {
        id: "ads-2",
        name: "Berry Panna Cotta Cups",
        description: "Silky vanilla cups finished with bright strawberry topping.",
        category: "Dessert",
        image: IMAGES.dessertBerry,
      },
      {
        id: "ads-3",
        name: "Assorted Cake Pops & Slices",
        description: "Bite-sized chocolate and vanilla sponge treats.",
        category: "Pastry",
        image: IMAGES.cake,
      },
    ],
  },
  {
    name: "Classic Hi-Tea & Strawberry Tart Bar",
    categoryName: "Dessert & Tea Service",
    description:
      "Refined afternoon tea menu perfect for bridal showers, seminars, and cozy gatherings.",
    image: IMAGES.dessertBerry,
    images: [IMAGES.dessertBerry, IMAGES.dessertFruit],
    pricePerPerson: 320,
    minGuests: 30,
    isFeatured: false,
    isAvailable: true,
    additionalInfo:
      "Includes tea urns, cups, stirrers, and chilled water dispensers.",
    menuItems: [
      {
        id: "cht-1",
        name: "Strawberry Cream Bowls",
        description: "Light fresh cream bowls topped with berries and toasted crumbs.",
        category: "Dessert",
        image: IMAGES.dessertBerry,
      },
      {
        id: "cht-2",
        name: "Mini Savory Salad Cups",
        description: "Crisp vegetable cups balancing the sweet selection.",
        category: "Savory",
        image: IMAGES.salad,
      },
      {
        id: "cht-3",
        name: "Masala Tea & Black Coffee",
        description: "Freshly steeped aromatic milk tea and dark roast coffee.",
        category: "Beverage",
        image: IMAGES.dessertFruit,
      },
    ],
  },
  {
    name: "Old Dhaka Traditional Feast",
    categoryName: "Traditional Bengali & Iftar",
    description:
      "Heritage Old Dhaka flavors combining slow-cooked curries, pulao, and festive dessert classics.",
    image: IMAGES.curry,
    images: [IMAGES.curry, IMAGES.biryani],
    pricePerPerson: 520,
    minGuests: 40,
    isFeatured: true,
    isAvailable: true,
    additionalInfo:
      "Ideal for Akika, Milad, housewarmings, and large family Iftar/dawat gatherings.",
    menuItems: [
      {
        id: "odt-1",
        name: "Puran Dhaka Beef Curry & Polao",
        description: "Richly spiced traditional curry served with fragrant rice.",
        category: "Main Course",
        image: IMAGES.curry,
      },
      {
        id: "odt-2",
        name: "Kacchi Rice Side Portion",
        description: "Classic aromatic spiced rice topped with crispy onions.",
        category: "Main Course",
        image: IMAGES.biryani,
      },
      {
        id: "odt-3",
        name: "Shahi Firni Bowl",
        description: "Chilled clay-cup inspired sweet rice pudding.",
        category: "Dessert",
        image: IMAGES.dessertFruit,
      },
    ],
  },
];

async function run() {
  const client = new MongoClient(MONGODB_URI);
  await client.connect();

  try {
    const db = client.db(DB_NAME);
    const categoriesCol = db.collection("categories");
    const packagesCol = db.collection("packages");
    const bookingsCol = db.collection("bookings");
    const now = new Date();

    // 1. Upsert categories and keep a map of name -> doc
    const categoryMap = new Map();
    let createdCats = 0;

    for (const cat of SEED_CATEGORIES) {
      const existing = await categoriesCol.findOne({
        name: { $regex: `^${cat.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
      });

      if (existing) {
        categoryMap.set(cat.name, existing);
      } else {
        const doc = {
          name: cat.name,
          description: cat.description,
          image: cat.image,
          createdAt: now,
          updatedAt: now,
        };
        const res = await categoriesCol.insertOne(doc);
        categoryMap.set(cat.name, { _id: res.insertedId, ...doc });
        createdCats++;
      }
    }

    console.log(`Categories ready: ${categoryMap.size} (${createdCats} newly created)`);

    // 2. Clean duplicate "Royal Wedding Feast" safely (keep any doc referenced by a booking)
    const rwfDocs = await packagesCol
      .find({ name: "Royal Wedding Feast" })
      .sort({ createdAt: 1 })
      .toArray();

    let keptRwf = null;
    if (rwfDocs.length > 0) {
      for (const doc of rwfDocs) {
        const usedInBooking = await bookingsCol.findOne({
          $or: [{ packageId: doc._id }, { packageId: String(doc._id) }],
        });
        if (usedInBooking) {
          keptRwf = doc;
          break;
        }
      }
      if (!keptRwf) {
        keptRwf = rwfDocs[0];
      }

      const duplicateIds = rwfDocs
        .filter((doc) => String(doc._id) !== String(keptRwf._id))
        .map((doc) => doc._id);

      if (duplicateIds.length > 0) {
        const delRes = await packagesCol.deleteMany({ _id: { $in: duplicateIds } });
        console.log(`Removed ${delRes.deletedCount} duplicate "Royal Wedding Feast" package(s).`);
      }

      // Sync any bookings pointing to the kept package so manager@gmail.com sees them
      const bookingSync = await bookingsCol.updateMany(
        {
          $or: [{ packageId: keptRwf._id }, { packageId: String(keptRwf._id) }],
          managerEmail: { $ne: MANAGER_EMAIL },
        },
        { $set: { managerEmail: MANAGER_EMAIL, updatedAt: new Date() } }
      );
      if (bookingSync.modifiedCount > 0) {
        console.log(`Synced ${bookingSync.modifiedCount} booking(s) to ${MANAGER_EMAIL}.`);
      }
    }

    // 3. Upsert all 12 unique packages
    let insertedPkgs = 0;
    let updatedPkgs = 0;

    for (const pkg of SEED_PACKAGES) {
      const cat = categoryMap.get(pkg.categoryName);
      const docFields = {
        name: pkg.name,
        description: pkg.description,
        categoryId: cat._id,
        categoryName: cat.name,
        image: pkg.image,
        images: pkg.images,
        pricePerPerson: pkg.pricePerPerson,
        minGuests: pkg.minGuests,
        menuItems: pkg.menuItems,
        additionalInfo: pkg.additionalInfo,
        businessName: BUSINESS_NAME,
        managerEmail: MANAGER_EMAIL,
        isAvailable: pkg.isAvailable,
        isFeatured: pkg.isFeatured,
        updatedAt: new Date(),
      };

      const existing = await packagesCol.findOne({ name: pkg.name });
      if (existing) {
        await packagesCol.updateOne({ _id: existing._id }, { $set: docFields });
        updatedPkgs++;
      } else {
        await packagesCol.insertOne({ ...docFields, createdAt: new Date() });
        insertedPkgs++;
      }
    }

    const totalPkgs = await packagesCol.countDocuments();
    console.log(
      `Packages complete: ${insertedPkgs} inserted, ${updatedPkgs} updated. Total in DB: ${totalPkgs}`
    );
  } finally {
    await client.close();
  }
}

run().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});