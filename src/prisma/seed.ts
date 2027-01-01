import "dotenv/config";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";

const IMG_BLACK_EMBROIDERED_ABAYA =
  "https://images.unsplash.com/photo-1682811958261-de6f76c415f6?w=700&auto=format&fit=crop&crop=top&q=85";
const IMG_BLACK_FLORAL_ABAYA =
  "https://images.unsplash.com/photo-1772474500365-c2c520545f44?w=700&auto=format&fit=crop&crop=top&q=85";
const IMG_BLACK_HIJAB_ABAYA =
  "https://images.unsplash.com/photo-1597578843067-5d33f44383db?w=700&auto=format&fit=crop&crop=top&q=85";
const IMG_BLACK_OUTDOOR_ABAYA =
  "https://images.unsplash.com/photo-1770964211782-013475eacc3f?w=700&auto=format&fit=crop&crop=top&q=85";
const IMG_BLACK_TREES_ABAYA =
  "https://images.unsplash.com/photo-1769159524453-7a55e53066d8?w=700&auto=format&fit=crop&crop=top&q=85";
const IMG_MAROON_GOWN =
  "https://images.unsplash.com/photo-1585487000160-6ebcfceb0d03?w=700&auto=format&fit=crop&crop=top&q=85";
const IMG_SAGE_GOWN =
  "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=700&auto=format&fit=crop&crop=top&q=85";
const IMG_BROWN_MODEST =
  "https://images.unsplash.com/photo-1757899524730-53bb45919299?w=700&auto=format&fit=crop&crop=top&q=85";
const IMG_FESTIVE_DRAPE =
  "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=700&auto=format&fit=crop&crop=top&q=85";
const IMG_ROSE_FLARED_GOWN =
  "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=700&auto=format&fit=crop&crop=top&q=85";

const IMG_BAG_TOTE_BROWN =
  "https://images.unsplash.com/photo-1624687943971-e86af76d57de?w=700&auto=format&fit=crop&q=85";
const IMG_BAG_HANDBAG =
  "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=700&auto=format&fit=crop&q=85";
const IMG_BAG_LEATHER =
  "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?w=700&auto=format&fit=crop&q=85";
const IMG_BAG_DESIGNER =
  "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=700&auto=format&fit=crop&q=85";
const IMG_BAG_CLASSIC =
  "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=700&auto=format&fit=crop&q=85";

export async function runSeed() {
  console.log("🌱 Seeding SMRI Atelier PostgreSQL database...");

  // 1. Admin & Sample Customer Users
  const adminEmail =
    process.env.DEFAULT_ADMIN_EMAIL || "admin@smri-atelier.com";
  const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD || "Admin@1234";
  const adminHash = await bcrypt.hash(adminPassword, 10);

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: "admin", status: "active" },
    create: {
      email: adminEmail,
      phone: "+8801800000000",
      username: "admin",
      firstName: "SMRI",
      lastName: "Admin",
      displayName: "Admin Manager",
      role: "admin",
      status: "active",
      password: adminHash,
      emailVerifiedAt: new Date(),
    },
  });

  const customerHash = await bcrypt.hash("Customer@1234", 10);
  const customerUser = await prisma.user.upsert({
    where: { email: "sumaiya@smri-atelier.com" },
    update: {},
    create: {
      email: "sumaiya@smri-atelier.com",
      phone: "01812345678",
      username: "sumaiya",
      firstName: "Sumaiya",
      lastName: "Rahman",
      displayName: "Sumaiya Rahman",
      address: "House 42, Road 11, Block D, Banani, Dhaka-1213",
      role: "user",
      status: "active",
      password: customerHash,
      emailVerifiedAt: new Date(),
    },
  });

  // 2. Site Configuration
  await prisma.siteConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      brandName: "SMRI Atelier",
      brandSubtitle: "Modest & Luxury",
      logoUrl: "/brand-logo.png",
      primaryColor: "#023F2F",
      accentColor: "#CD9D3B",
      categoryBandColor: "#436658",
      categoryBandTitle: "Shop By Category",
      showMarquee: true,
      deliveryFeeInsideDhaka: 70,
      deliveryFeeOutsideDhaka: 130,
      freeDeliveryThreshold: 2500,
      isFreeDeliveryAll: false,
      hotline: "+880 1800-000000",
      whatsappNumber: "+8801800000000",
      messengerUrl: "https://m.me/",
      email: "support@smri-atelier.com",
      address: "Dhaka, Bangladesh (All Over Bangladesh Delivery)",
      facebookUrl: "https://facebook.com",
      instagramUrl: "https://instagram.com",
      youtubeUrl: "https://youtube.com",
      footerAbout:
        "Handcrafted Dubai Cherry Abayas, Sabiha Gown Borka & Luxury Ladies Bags across Bangladesh.",
      footerCopyright: "Copyright © 2026 SMRI Atelier • All rights reserved.",
      footerSubtext: "Modest Couture & Luxury Handbags in Bangladesh",
      paymentMethods: [
        "bKash",
        "Nagad",
        "Rocket",
        "VISA",
        "Mastercard",
        "Cash on Delivery",
      ],
      trustFeatures: [
        { title: "Fast Delivery", subtitle: "All Over Bangladesh" },
        { title: "Easy Exchange", subtitle: "7 Days Return Policy" },
        { title: "Original Fabric", subtitle: "100% Dubai Cherry & Nida" },
        { title: "24/7 Support", subtitle: "Dedicated WhatsApp Help" },
      ],
    },
  });

  // 3. Navbar & Sub-Navbar Items
  const existingNavCount = await prisma.navbarItem.count();
  if (existingNavCount === 0) {
    await prisma.navbarItem.create({
      data: { label: "Home", href: "/", sortOrder: 0, isVisible: true },
    });

    const allCat = await prisma.navbarItem.create({
      data: {
        label: "All Category",
        href: "/#categories",
        sortOrder: 1,
        isVisible: true,
      },
    });
    await prisma.navbarItem.createMany({
      data: [
        { label: "New Arrival Borka", href: "/#new-arrivals", sortOrder: 0, parentId: allCat.id },
        { label: "Embroidery Borka", href: "/#embroidery-borka", sortOrder: 1, parentId: allCat.id },
        { label: "Gown & Abaya", href: "/#gown-abaya", sortOrder: 2, parentId: allCat.id },
        { label: "Sabiha Gown Collection", href: "/product/sabiha-black", sortOrder: 3, parentId: allCat.id },
        { label: "Stylish Ladies Bag", href: "/#ladies-bag", sortOrder: 4, parentId: allCat.id },
      ],
    });

    const newArr = await prisma.navbarItem.create({
      data: {
        label: "New Arrival",
        href: "/#new-arrivals",
        sortOrder: 2,
        isVisible: true,
      },
    });
    await prisma.navbarItem.createMany({
      data: [
        { label: "Sabiha Gown Borka (Black)", href: "/product/sabiha-black", sortOrder: 0, parentId: newArr.id },
        { label: "Sabiha Gown (Rose Mauve)", href: "/product/sabiha-mauve", sortOrder: 1, parentId: newArr.id },
        { label: "Dubai Cherry Collection", href: "/#new-arrivals", sortOrder: 2, parentId: newArr.id },
      ],
    });

    const embNav = await prisma.navbarItem.create({
      data: {
        label: "Embroidery Borka",
        href: "/#embroidery-borka",
        sortOrder: 3,
        isVisible: true,
      },
    });
    await prisma.navbarItem.createMany({
      data: [
        { label: "Malisha Zaitan Borka", href: "/product/malisha-zaitan", sortOrder: 0, parentId: embNav.id },
        { label: "Arifa Stonework Borka", href: "/product/arifa-embroidered", sortOrder: 1, parentId: embNav.id },
        { label: "All Embroidered Abayas", href: "/#embroidery-borka", sortOrder: 2, parentId: embNav.id },
      ],
    });

    const bagNav = await prisma.navbarItem.create({
      data: {
        label: "Ladies Bag",
        href: "/#ladies-bag",
        sortOrder: 4,
        isVisible: true,
      },
    });
    await prisma.navbarItem.createMany({
      data: [
        { label: "Luxury Leather Tote Bag", href: "/product/bag-tote-camel", sortOrder: 0, parentId: bagNav.id },
        { label: "Black Structured Handbag", href: "/product/bag-classic-black", sortOrder: 1, parentId: bagNav.id },
        { label: "All Ladies Bags", href: "/#ladies-bag", sortOrder: 2, parentId: bagNav.id },
      ],
    });
  }

  // 4. Marquees
  const existingMarquees = await prisma.marqueeItem.count();
  if (existingMarquees === 0) {
    await prisma.marqueeItem.createMany({
      data: [
        {
          text: "Hotline: +880 1800-000000   💬   WhatsApp: +880 1800-000000",
          sortOrder: 0,
          isActive: true,
        },
        {
          text: "🎉 অরিজিনাল দুবাই চেরি ও সফট নিদা বোরকায় সারাদেশে ক্যাশ অন ডেলিভারি সুবিধা 🎉",
          sortOrder: 1,
          isActive: true,
        },
        {
          text: "✨ ৭ দিনের সহজ সাইজ এক্সচেঞ্জ গ্যারান্টি • ২৫০০+ টাকায় ফ্রি ডেলিভারি ✨",
          sortOrder: 2,
          isActive: true,
        },
      ],
    });
  }

  // 5. Hero Slides
  const existingSlides = await prisma.heroSlide.count();
  if (existingSlides === 0) {
    await prisma.heroSlide.createMany({
      data: [
        {
          title: "সকল বোরকা ও আবায়ায়",
          subtitle: "SMRI ATELIER • FESTIVE CAMPAIGN",
          description:
            "অরিজিনাল দুবাই চেরি ও সফট নিদা ফেব্রিকে তৈরি প্রিমিয়াম বোরকা এখন সারাদেশে হোম ডেলিভারিতে!",
          badge: "ফ্ল্যাট",
          discountHighlight: "৩০০",
          durationBadge: "মাত্র ২৪ ঘণ্টার জন্য!",
          buttonText: "Shop Collection",
          buttonLink: "#new-arrivals",
          bgGradient: "from-[#f8f5ef] via-[#ffffff] to-[#eef5f2]",
          imageUrl: IMG_BLACK_HIJAB_ABAYA,
          showcaseImages: [
            IMG_BLACK_EMBROIDERED_ABAYA,
            IMG_MAROON_GOWN,
            IMG_SAGE_GOWN,
          ],
          imagePosition: "object-top",
          sortOrder: 0,
          isActive: true,
        },
        {
          title: "Sabiha Gown Borka Edition",
          subtitle: "DUBAI CHERRY FABRIC COLLECTION",
          description:
            "নিখুঁত এমব্রয়ডারি ও ৬০ ইঞ্চি ফ্লোয়িং ঘেরের নতুন সাবিহা গাউন বোরকা কালেকশন এখন স্টকে।",
          badge: "ছাড়",
          discountHighlight: "২৮%",
          durationBadge: "সীমিত স্টক অফার!",
          buttonText: "Explore Borka",
          buttonLink: "#top-selling",
          bgGradient: "from-[#eff5f2] via-[#ffffff] to-[#fbf6eb]",
          imageUrl: IMG_SAGE_GOWN,
          showcaseImages: [
            IMG_BLACK_HIJAB_ABAYA,
            IMG_BROWN_MODEST,
            IMG_BLACK_FLORAL_ABAYA,
          ],
          imagePosition: "object-top",
          sortOrder: 1,
          isActive: true,
        },
        {
          title: "Exclusive Ladies Bag",
          subtitle: "LUXURY TOTE & CROSSBODY SERIES",
          description:
            "নিত্যদিনের ব্যবহার ও পার্টির জন্য আধুনিক ডিজাইনের প্রিমিয়াম লেদার ও টোট হ্যান্ডব্যাগ কালেকশন।",
          badge: "অফার",
          discountHighlight: "৩০%",
          durationBadge: "সারাদেশে ক্যাশ অন ডেলিভারি",
          buttonText: "Browse Bags",
          buttonLink: "#ladies-bag",
          bgGradient: "from-[#fbf7ee] via-[#ffffff] to-[#f0f5f2]",
          imageUrl: IMG_BAG_TOTE_BROWN,
          showcaseImages: [
            IMG_BAG_TOTE_BROWN,
            IMG_BAG_HANDBAG,
            IMG_BAG_DESIGNER,
          ],
          imagePosition: "object-center",
          sortOrder: 2,
          isActive: true,
        },
      ],
    });
  }

  // 6. Categories
  const categoryData = [
    { name: "Embroidery Borka", slug: "embroidery-borka", image: IMG_BLACK_EMBROIDERED_ABAYA, sortOrder: 0 },
    { name: "New Arrival", slug: "new-arrival", image: IMG_MAROON_GOWN, sortOrder: 1 },
    { name: "Sabiha Gown Borka", slug: "sabiha-gown", image: IMG_BLACK_HIJAB_ABAYA, sortOrder: 2 },
    { name: "Dubai Cherry Abaya", slug: "gown-abaya", image: IMG_SAGE_GOWN, sortOrder: 3 },
    { name: "Ladies Bag", slug: "ladies-bag", image: IMG_BAG_HANDBAG, sortOrder: 4 },
    { name: "Party & Kaftan", slug: "party-kaftan", image: IMG_BLACK_FLORAL_ABAYA, sortOrder: 5 },
  ];

  const categoryMap: Record<string, string> = {};
  for (const cat of categoryData) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
    categoryMap[cat.slug] = record.id;
  }

  // 7. Homepage Sections
  const sectionsData = [
    { key: "new-arrivals", title: "New Arrival", filterType: "isNew", filterCategorySlug: null, initialLimit: 8, sortOrder: 0 },
    { key: "ladies-bag", title: "Ladies Bag", filterType: "category", filterCategorySlug: "ladies-bag", initialLimit: 4, sortOrder: 1 },
    { key: "top-selling", title: "Top Selling Products", filterType: "isTopSelling", filterCategorySlug: null, initialLimit: 8, sortOrder: 2 },
    { key: "embroidery-borka", title: "Embroidery Borka", filterType: "category", filterCategorySlug: "embroidery-borka", initialLimit: 8, sortOrder: 3 },
    { key: "gown-abaya", title: "Gown & Abaya", filterType: "category", filterCategorySlug: "gown-abaya", initialLimit: 8, sortOrder: 4 },
  ];

  for (const sec of sectionsData) {
    await prisma.homeSection.upsert({
      where: { key: sec.key },
      update: {},
      create: sec,
    });
  }

  // 8. Products Catalog
  const borkaHighlights = [
    "অরিজিনাল দুবাই চেরি ফেব্রিক",
    "নিখুঁত এমব্রয়ডারি ও স্টোন ওয়ার্ক",
    "লং সাইজ : ৫০, ৫২, ৫৪, ৫৬",
    "৫০ / ৬০ ইঞ্চি ফ্লোয়িং ঘেরের ডিজাইন",
  ];
  const bagHighlights = [
    "প্রিমিয়াম ইমপোর্টেড সফট লেদার টেক্সচার",
    "ডাবল জিপার ও মেটাল লক ফিনিশিং",
    "লং অ্যাডজাস্টেবল শোল্ডার স্ট্র্যাপ সহ",
    "পর্যাপ্ত স্পেস ও ইনসাইড পকেট",
  ];

  const productsSeed = [
    {
      slug: "sabiha-black",
      name: "Sabiha Gown Borka ( Black )",
      categorySlug: "embroidery-borka",
      price: 1050,
      priceMax: 1250,
      originalPrice: 1450,
      discountPercentage: 28,
      image: IMG_BLACK_HIJAB_ABAYA,
      isNew: true,
      isFeatured: true,
      isTopSelling: true,
      viewerCount: 44,
    },
    {
      slug: "sabiha-mauve",
      name: "Sabiha Gown Borka ( Rose Mauve )",
      categorySlug: "embroidery-borka",
      price: 1050,
      priceMax: 1250,
      originalPrice: 1450,
      discountPercentage: 28,
      image: IMG_MAROON_GOWN,
      isNew: true,
      isTopSelling: true,
      viewerCount: 31,
    },
    {
      slug: "sabiha-lavender",
      name: "Sabiha Gown Borka ( Lavender )",
      categorySlug: "gown-abaya",
      price: 1050,
      priceMax: 1250,
      originalPrice: 1450,
      discountPercentage: 28,
      image: IMG_ROSE_FLARED_GOWN,
      isTopSelling: true,
      viewerCount: 22,
    },
    {
      slug: "sabiha-coffee",
      name: "Sabiha Gown Borka ( Coffee )",
      categorySlug: "gown-abaya",
      price: 1050,
      priceMax: 1250,
      originalPrice: 1450,
      discountPercentage: 28,
      image: IMG_BROWN_MODEST,
      isTopSelling: true,
      viewerCount: 29,
    },
    {
      slug: "malisha-zaitan",
      name: "Malisha Zaitan Borka ( Black )",
      categorySlug: "embroidery-borka",
      price: 1250,
      priceMax: 1500,
      originalPrice: 1750,
      discountPercentage: 27,
      image: IMG_BLACK_EMBROIDERED_ABAYA,
      isTopSelling: true,
    },
    {
      slug: "faiza-abaya",
      name: "Faiza Karchupi Gown Abaya",
      categorySlug: "gown-abaya",
      price: 1350,
      priceMax: 1550,
      originalPrice: 1850,
      discountPercentage: 25,
      image: IMG_BLACK_FLORAL_ABAYA,
      isTopSelling: true,
    },
    {
      slug: "fatema-cherry",
      name: "Fatema Dubai Cherry Abaya",
      categorySlug: "gown-abaya",
      price: 1190,
      priceMax: 1390,
      originalPrice: 1650,
      discountPercentage: 26,
      image: IMG_SAGE_GOWN,
      isTopSelling: true,
    },
    {
      slug: "arifa-embroidered",
      name: "Arifa Stonework Luxury Borka",
      categorySlug: "embroidery-borka",
      price: 1450,
      priceMax: 1690,
      originalPrice: 1950,
      discountPercentage: 24,
      image: IMG_BLACK_OUTDOOR_ABAYA,
      isTopSelling: true,
    },
    {
      slug: "noor-nida",
      name: "Noor Pure Nida Butterfly Borka",
      categorySlug: "gown-abaya",
      price: 1150,
      priceMax: 1350,
      originalPrice: 1550,
      discountPercentage: 25,
      image: IMG_BLACK_TREES_ABAYA,
      isTopSelling: true,
    },
    {
      slug: "mehreen-kaftan",
      name: "Mehreen Festive Kaftan Abaya",
      categorySlug: "gown-abaya",
      price: 1490,
      priceMax: 1750,
      originalPrice: 2100,
      discountPercentage: 29,
      image: IMG_FESTIVE_DRAPE,
      isTopSelling: true,
    },
    {
      slug: "sumaiya-emerald",
      name: "Sumaiya Pastel Emerald Abaya",
      categorySlug: "embroidery-borka",
      price: 1290,
      priceMax: 1490,
      originalPrice: 1750,
      discountPercentage: 26,
      image: IMG_SAGE_GOWN,
      isTopSelling: true,
    },
    {
      slug: "alisha-black",
      name: "Alisha Designer Shimmer Borka",
      categorySlug: "embroidery-borka",
      price: 1390,
      priceMax: 1590,
      originalPrice: 1850,
      discountPercentage: 25,
      image: IMG_BLACK_HIJAB_ABAYA,
      isTopSelling: true,
    },
    {
      slug: "zara-front-open",
      name: "Zara Front Open Mirror Abaya",
      categorySlug: "embroidery-borka",
      price: 1350,
      priceMax: 1550,
      originalPrice: 1800,
      discountPercentage: 25,
      image: IMG_BLACK_FLORAL_ABAYA,
      isNew: true,
    },
    {
      slug: "tasnim-irani",
      name: "Tasnim Irani 2-Part Khimar Set",
      categorySlug: "gown-abaya",
      price: 1250,
      priceMax: 1450,
      originalPrice: 1650,
      discountPercentage: 24,
      image: IMG_MAROON_GOWN,
      isNew: true,
    },
    {
      slug: "humayra-pearl",
      name: "Humayra Pearl Sleeve Borka",
      categorySlug: "embroidery-borka",
      price: 1180,
      priceMax: 1380,
      originalPrice: 1550,
      discountPercentage: 23,
      image: IMG_BROWN_MODEST,
      isNew: true,
    },
    {
      slug: "raisa-umbrela",
      name: "Raisa 60-Inch Umbrella Cut Borka",
      categorySlug: "gown-abaya",
      price: 1120,
      priceMax: 1320,
      originalPrice: 1490,
      discountPercentage: 25,
      image: IMG_BLACK_EMBROIDERED_ABAYA,
      isNew: true,
    },
    // Ladies Bags
    {
      slug: "bag-tote-camel",
      name: "Stylish Ladies Luxury Tote Bag",
      categorySlug: "ladies-bag",
      price: 890,
      originalPrice: 1250,
      discountPercentage: 29,
      image: IMG_BAG_TOTE_BROWN,
      isNew: true,
      isBag: true,
    },
    {
      slug: "bag-classic-black",
      name: "Modern Black Structured Handbag",
      categorySlug: "ladies-bag",
      price: 950,
      originalPrice: 1350,
      discountPercentage: 30,
      image: IMG_BAG_DESIGNER,
      isBag: true,
    },
    {
      slug: "bag-fashion-cross",
      name: "Trendy Crossbody Shoulder Purse",
      categorySlug: "ladies-bag",
      price: 790,
      originalPrice: 1100,
      discountPercentage: 28,
      image: IMG_BAG_HANDBAG,
      isBag: true,
    },
    {
      slug: "bag-elegant-leather",
      name: "Classic Coffee Leather Handbag",
      categorySlug: "ladies-bag",
      price: 1050,
      originalPrice: 1450,
      discountPercentage: 28,
      image: IMG_BAG_LEATHER,
      isBag: true,
    },
    {
      slug: "bag-daily-commute",
      name: "Everyday Pastel Carryall Bag",
      categorySlug: "ladies-bag",
      price: 850,
      originalPrice: 1150,
      discountPercentage: 26,
      image: IMG_BAG_CLASSIC,
      isBag: true,
    },
  ];

  for (const p of productsSeed) {
    const isBag = Boolean(p.isBag);
    await prisma.product.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        slug: p.slug,
        name: p.name,
        categoryId: categoryMap[p.categorySlug] || categoryMap["embroidery-borka"],
        price: p.price,
        priceMax: p.priceMax ?? null,
        originalPrice: p.originalPrice ?? null,
        discountPercentage: p.discountPercentage ?? null,
        image: p.image,
        images: isBag
          ? [p.image, IMG_BAG_HANDBAG, IMG_BAG_TOTE_BROWN, IMG_BAG_DESIGNER]
          : [p.image, IMG_MAROON_GOWN, IMG_BLACK_EMBROIDERED_ABAYA, IMG_SAGE_GOWN],
        rating: 0,
        reviewsCount: 0,
        isNew: Boolean(p.isNew),
        isFeatured: Boolean(p.isFeatured),
        isTopSelling: Boolean(p.isTopSelling),
        inStock: true,
        stockCount: 25,
        sku: `SM-${p.slug.toUpperCase()}`,
        fabric: isBag
          ? "Premium Export Vegan PU Leather"
          : "অরিজিনাল দুবাই চেরি ফেব্রিক",
        shortHeadline: isBag
          ? `${p.name} — নিত্যদিন বা যেকোনো অনুষ্ঠানের জন্য পারফেক্ট স্টাইলিশ লেডিস হ্যান্ডব্যাগ 💕`
          : `${p.name} 🌸 — একদম আরামদায়ক ও প্রিমিয়াম কোয়ালিটির আরাবিয়ান ও আধুনিক বোরকা 💕`,
        description: `${p.name} তৈরি করা হয়েছে অরিজিনাল ইমপোর্টেড ফেব্রিকে, যা বাংলাদেশের আবহাওয়ায় সারাদিন আরামদায়ক থাকে এবং চমৎকার ড্র্যাপ ও প্রিমিয়াম লুক দেয়।`,
        bengaliHighlights: isBag ? bagHighlights : borkaHighlights,
        sizes: isBag ? ["Medium", "Large"] : ["৫০", "৫২", "৫৪", "৫৬"],
        sizeLabel: isBag ? "সাইজ" : "লং সাইজ",
        packageOptions: isBag
          ? [{ label: "Single Bag", price: p.price }]
          : [
              { label: "শুধু বোরকা", price: p.price },
              { label: "হিজাব সহ", price: p.priceMax || p.price + 200 },
            ],
        tags: ["New Arrival 2026", "SMRI Collection", p.name],
        specifications: isBag
          ? {
              ম্যাটেরিয়াল: "হাই-গ্রেড ফক্স লেদার",
              কম্পার্টমেন্ট: "২টি প্রধান চেম্বার + জিপার পকেট",
              ডেলিভারি: "ঢাকায় ২৪-৪৮ ঘণ্টা, ঢাকার বাইরে ২-৩ দিন",
            }
          : {
              ফেব্রিক: "অরিজিনাল দুবাই চেরি (২৮০ জিএসএম)",
              সাইজসমূহ: "৫০, ৫২, ৫৪, ৫৬ ইঞ্চি লং",
              "ঘের (গিয়ার)": "৫০ থেকে ৬০ ইঞ্চি ফ্লোয়িং ঘের",
              "সেট অপশন": "শুধু বোরকা অথবা ম্যাচিং হিজাব সহ",
            },
        viewerCount: p.viewerCount || 36,
      },
    });
  }

  // 9. Sample Reviews for Sabiha Black
  const sabihaBlack = await prisma.product.findUnique({
    where: { slug: "sabiha-black" },
  });
  if (sabihaBlack) {
    const revCount = await prisma.review.count({
      where: { productId: sabihaBlack.id },
    });
    if (revCount === 0) {
      await prisma.review.createMany({
        data: [
          {
            productId: sabihaBlack.id,
            userId: customerUser.id,
            userName: "Sumaiya Rahman",
            rating: 5,
            comment:
              "মাশাআল্লাহ! বোরকার কাপড়ের মান অনেক ভালো এবং সেলাই একদম নিখুঁত। সাইজ ৫৪ আমার একদম পারফেক্ট হয়েছে।",
            verified: true,
          },
          {
            productId: sabihaBlack.id,
            userName: "Farhana Yasmin",
            rating: 5,
            comment:
              "দুবাই চেরি কাপড়টা খুবই সফট আর গরমে আরামদায়ক। হিজাব সহ অর্ডার করেছিলাম, ম্যাচিং একদম দারুণ হয়েছে।",
            verified: true,
          },
        ],
      });
      await prisma.product.update({
        where: { id: sabihaBlack.id },
        data: { rating: 5, reviewsCount: 2 },
      });
    }
  }

  // 10. Coupons
  const coupons = [
    { code: "SMRI10", discountPercent: 10, minOrderAmount: 0, isActive: true },
    { code: "EID2026", discountPercent: 10, minOrderAmount: 1000, isActive: true },
    { code: "BORKA10", discountPercent: 10, minOrderAmount: 0, isActive: true },
  ];
  for (const c of coupons) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      update: {},
      create: c,
    });
  }

  // 11. Sample Order for Seeded Customer
  const existingOrders = await prisma.order.count();
  if (existingOrders === 0 && sabihaBlack) {
    await prisma.order.create({
      data: {
        orderNumber: "SM-98214",
        userId: customerUser.id,
        customerName: "Sumaiya Rahman",
        customerPhone: "01812345678",
        customerAddress: "House 42, Road 11, Block D, Banani, Dhaka-1213",
        deliveryZone: "dhaka",
        deliveryFee: 70,
        subtotal: 1250,
        discountAmount: 0,
        grandTotal: 1320,
        paymentMethod: "cod",
        status: "shipped",
        courierName: "Steadfast Courier",
        items: {
          create: [
            {
              productId: sabihaBlack.id,
              productName: sabihaBlack.name,
              productImage: sabihaBlack.image,
              selectedSize: "৫৪",
              selectedOption: "হিজাব সহ",
              quantity: 1,
              unitPrice: 1250,
            },
          ],
        },
      },
    });
  }

  console.log(`✅ Seeded Admin (${adminUser.email}) & Customer (${customerUser.email}) + Full Catalog & CMS!`);
}

// Execute when run directly via `bun run src/prisma/seed.ts`
const isDirectSeedRun = process.argv[1]?.replace(/\\/g, "/").endsWith("seed.ts");
if (isDirectSeedRun) {
  runSeed()
    .then(async () => {
      await prisma.$disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("❌ Seed failed:", err);
      await prisma.$disconnect();
      process.exit(1);
    });
}
