import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL as string,
});
const prisma = new PrismaClient({ adapter });

const IMG = {
  bannerLeft:
    'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=1400&q=80&auto=format&fit=crop',
  bannerMidUp:
    'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=900&q=80&auto=format&fit=crop',
  bannerMidDown:
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900&q=80&auto=format&fit=crop',
  bannerRight:
    'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1000&q=80&auto=format&fit=crop',
  mid1:
    'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=900&q=80&auto=format&fit=crop',
  mid2:
    'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=900&q=80&auto=format&fit=crop',
  mid3:
    'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=900&q=80&auto=format&fit=crop',
  lower:
    'https://images.unsplash.com/photo-1553413077-190dd305871c?w=1600&q=80&auto=format&fit=crop',

  catFashion:
    'https://images.unsplash.com/photo-1445205170230-053b83016050?w=600&q=80&auto=format&fit=crop',
  catElectronics:
    'https://images.unsplash.com/photo-1468495244123-6c6c332eeece?w=600&q=80&auto=format&fit=crop',
  catHome:
    'https://images.unsplash.com/photo-1556911220-bff31c812dba?w=600&q=80&auto=format&fit=crop',
  catSports:
    'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=600&q=80&auto=format&fit=crop',
  catAccessories:
    'https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=600&q=80&auto=format&fit=crop',
  catFootwear:
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80&auto=format&fit=crop',
  catBeauty:
    'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600&q=80&auto=format&fit=crop',

  shop1Logo:
    'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=400&q=80&auto=format&fit=crop',
  shop1Cover:
    'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=1400&q=80&auto=format&fit=crop',
  shop2Logo:
    'https://images.unsplash.com/photo-1497366216548-37526070297c?w=400&q=80&auto=format&fit=crop',
  shop2Cover:
    'https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=1400&q=80&auto=format&fit=crop',
  shop3Logo:
    'https://images.unsplash.com/photo-1556761175-b413da4baf72?w=400&q=80&auto=format&fit=crop',
  shop3Cover:
    'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1400&q=80&auto=format&fit=crop',
  kycSample:
    'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=900&q=80&auto=format&fit=crop',

  pTshirt:
    'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80&auto=format&fit=crop',
  pTshirt2:
    'https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=800&q=80&auto=format&fit=crop',
  pHoodie:
    'https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800&q=80&auto=format&fit=crop',
  pJacket:
    'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&q=80&auto=format&fit=crop',
  pEarbuds:
    'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=800&q=80&auto=format&fit=crop',
  pHeadphones:
    'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80&auto=format&fit=crop',
  pWatch:
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80&auto=format&fit=crop',
  pSmartwatch:
    'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=800&q=80&auto=format&fit=crop',
  pBottle:
    'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=800&q=80&auto=format&fit=crop',
  pLamp:
    'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800&q=80&auto=format&fit=crop',
  pSneaker:
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80&auto=format&fit=crop',
  pBag:
    'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80&auto=format&fit=crop',
  pSunglasses:
    'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=800&q=80&auto=format&fit=crop',
  pSkincare:
    'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=800&q=80&auto=format&fit=crop',
  pYoga:
    'https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=800&q=80&auto=format&fit=crop',
};

async function main() {
  const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS) || 10;

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@ovanoa.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@123456';

  const sellerEmail = process.env.SEED_SELLER_EMAIL || 'seller@ovanoa.com';
  const sellerPassword = process.env.SEED_SELLER_PASSWORD || 'Seller@123456';

  const seller2Email = 'apex@ovanoa.com';
  const seller3Email = 'sunrise@ovanoa.com';

  const buyerEmail = process.env.SEED_BUYER_EMAIL || 'buyer@ovanoa.com';
  const buyerPassword = process.env.SEED_BUYER_PASSWORD || 'Buyer@123456';

  const [adminHash, sellerHash, buyerHash] = await Promise.all([
    bcrypt.hash(adminPassword, saltRounds),
    bcrypt.hash(sellerPassword, saltRounds),
    bcrypt.hash(buyerPassword, saltRounds),
  ]);

  // 1. Users
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: 'admin', isVerified: true, isBlocked: false, password: adminHash },
    create: {
      email: adminEmail,
      firstName: 'Admin',
      lastName: 'Ovanoa',
      username: 'admin',
      password: adminHash,
      role: 'admin',
      activeMode: 'buyer',
      country: 'United States',
      phone: '+1 800 555 0100',
      isVerified: true,
    },
  });

  const sellerUser = await prisma.user.upsert({
    where: { email: sellerEmail },
    update: {
      role: 'seller',
      activeMode: 'seller',
      isVerified: true,
      isBlocked: false,
      password: sellerHash,
    },
    create: {
      email: sellerEmail,
      firstName: 'Rahim',
      lastName: 'Trading',
      password: sellerHash,
      role: 'seller',
      activeMode: 'seller',
      country: 'Bangladesh',
      city: 'Dhaka',
      address: 'House 12, Road 7, Banani',
      phone: '+880 1711 000001',
      isVerified: true,
    },
  });

  const seller2User = await prisma.user.upsert({
    where: { email: seller2Email },
    update: { role: 'seller', activeMode: 'seller', isVerified: true, isBlocked: false },
    create: {
      email: seller2Email,
      firstName: 'Marcus',
      lastName: 'Chen',
      password: sellerHash,
      role: 'seller',
      activeMode: 'seller',
      country: 'United States',
      city: 'Los Angeles',
      phone: '+1 310 555 0144',
      isVerified: true,
    },
  });

  const seller3User = await prisma.user.upsert({
    where: { email: seller3Email },
    update: { role: 'seller', activeMode: 'seller', isVerified: true, isBlocked: false },
    create: {
      email: seller3Email,
      firstName: 'Ayesha',
      lastName: 'Karim',
      password: sellerHash,
      role: 'seller',
      activeMode: 'seller',
      country: 'India',
      city: 'Mumbai',
      phone: '+91 98200 12345',
      isVerified: true,
    },
  });

  const buyer = await prisma.user.upsert({
    where: { email: buyerEmail },
    update: { isVerified: true, isBlocked: false, password: buyerHash },
    create: {
      email: buyerEmail,
      firstName: 'Daniel',
      lastName: 'Brooks',
      password: buyerHash,
      role: 'buyer',
      activeMode: 'buyer',
      country: 'United States',
      city: 'New York',
      address: '450 Lexington Ave',
      phone: '+1 212 555 0188',
      isVerified: true,
    },
  });

  // 2. Sellers / Shops
  const shop1 = await prisma.seller.upsert({
    where: { sellerId: sellerUser.id },
    update: {
      shopPhoto: IMG.shop1Logo,
      shopCoverPhoto: IMG.shop1Cover,
      sellerStatus: 'approved',
    },
    create: {
      sellerId: sellerUser.id,
      shopName: 'Global Trade Hub',
      shopPhoto: IMG.shop1Logo,
      shopCoverPhoto: IMG.shop1Cover,
      discription:
        'Verified B2B wholesale supplier specializing in organic apparel, electronics, and lifestyle goods with fast international dispatch.',
      sellerStatus: 'approved',
      nationalId: [IMG.kycSample, IMG.kycSample],
      tradeLicense: IMG.kycSample,
    },
  });

  const shop2 = await prisma.seller.upsert({
    where: { sellerId: seller2User.id },
    update: {
      shopPhoto: IMG.shop2Logo,
      shopCoverPhoto: IMG.shop2Cover,
      sellerStatus: 'approved',
    },
    create: {
      sellerId: seller2User.id,
      shopName: 'Apex Wholesale Co.',
      shopPhoto: IMG.shop2Logo,
      shopCoverPhoto: IMG.shop2Cover,
      discription:
        'US-based bulk distributor for consumer electronics, smart accessories, footwear, and modern home essentials.',
      sellerStatus: 'approved',
      nationalId: [IMG.kycSample, IMG.kycSample],
      tradeLicense: IMG.kycSample,
    },
  });

  await prisma.seller.upsert({
    where: { sellerId: seller3User.id },
    update: {
      shopPhoto: IMG.shop3Logo,
      shopCoverPhoto: IMG.shop3Cover,
      sellerStatus: 'pending',
    },
    create: {
      sellerId: seller3User.id,
      shopName: 'Sunrise Apparel Exports',
      shopPhoto: IMG.shop3Logo,
      shopCoverPhoto: IMG.shop3Cover,
      discription:
        'Export-grade knitwear, denim, and athleisure garments directly from Mumbai manufacturing facilities.',
      sellerStatus: 'pending',
      nationalId: [IMG.kycSample, IMG.kycSample],
      tradeLicense: IMG.kycSample,
      shopInfo: IMG.kycSample,
    },
  });

  // 3. Banners (All 6 dynamic slots!)
  await prisma.banner.deleteMany();
  await prisma.banner.create({
    data: {
      topLeftBanners: [IMG.bannerLeft],
      topMiddleUpBanners: [IMG.bannerMidUp],
      topMiddleDownBanners: [IMG.bannerMidDown],
      topRightBanners: [IMG.bannerRight],
      middleSectionBanners: [IMG.mid1, IMG.mid2, IMG.mid3],
      lowerSectionBanners: [IMG.lower],
    },
  });

  // 4. Categories (7 dynamic categories with Unsplash images)
  const categoryDefs = [
    { title: 'Fashion', image: IMG.catFashion },
    { title: 'Electronics', image: IMG.catElectronics },
    { title: 'Home & Kitchen', image: IMG.catHome },
    { title: 'Sports & Field', image: IMG.catSports },
    { title: 'Accessories', image: IMG.catAccessories },
    { title: 'Footwear', image: IMG.catFootwear },
    { title: 'Beauty & Care', image: IMG.catBeauty },
  ];

  const categories: Record<string, { id: string; title: string }> = {};
  for (const def of categoryDefs) {
    const cat = await prisma.category.upsert({
      where: { title: def.title },
      update: { image: def.image },
      create: { title: def.title, image: def.image },
    });
    categories[def.title] = cat;
  }

  // 5. Products (12 Approved + 2 Pending. 100% dynamic Unsplash media)
  await prisma.productView.deleteMany();
  await prisma.wishlist.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.product.deleteMany();

  const productData = [
    {
      title: 'Organic Cotton Wholesale T-Shirts (Pack of 50)',
      price: 180,
      originalPrice: 245,
      unit: 'Per Box',
      brand: 'ImexBasics',
      colors: ['Black', 'White', 'Navy'],
      quantityKg: 15,
      minimalQuantity: 5,
      shortDescription: '180 GSM combed cotton tees ready for OEM branding.',
      description: 'Premium 100% organic cotton t-shirts ideal for retail brands and corporate uniforms. Custom neck labels and bulk polybag packaging included.',
      categoryId: categories['Fashion'].id,
      sellerId: shop1.id,
      thumbnail: IMG.pTshirt,
      pictures: [IMG.pTshirt, IMG.pTshirt2],
      status: 'approved' as const,
      viewsCount: 124,
    },
    {
      title: 'Heavyweight Fleece Pullover Hoodies (20 Pcs)',
      price: 290,
      originalPrice: 360,
      unit: 'Per Box',
      brand: 'UrbanWeave',
      colors: ['Charcoal', 'Heather Grey', 'Forest Green'],
      quantityKg: 18,
      minimalQuantity: 3,
      shortDescription: '320 GSM brushed fleece hoodies for streetwear brands.',
      description: 'Export-quality unisex hoodies with double-lined hood and reinforced stitching. Private label embroidery supported.',
      categoryId: categories['Fashion'].id,
      sellerId: shop1.id,
      thumbnail: IMG.pHoodie,
      pictures: [IMG.pHoodie, IMG.pTshirt2],
      status: 'approved' as const,
      viewsCount: 89,
    },
    {
      title: 'Wireless Bluetooth 5.3 Earbuds Bulk Lot (30 Units)',
      price: 210,
      originalPrice: 310,
      unit: 'Per Box',
      brand: 'SoundCore OEM',
      colors: ['Matte Black', 'Pearl White'],
      quantityKg: 5,
      minimalQuantity: 4,
      shortDescription: 'ENC noise cancellation earbuds with USB-C charging case.',
      description: '30-unit retail boxed lot. Up to 36 hours total battery life, IPX5 water resistant, ready for e-commerce resale.',
      categoryId: categories['Electronics'].id,
      sellerId: shop2.id,
      thumbnail: IMG.pEarbuds,
      pictures: [IMG.pEarbuds, IMG.pHeadphones],
      status: 'approved' as const,
      viewsCount: 156,
    },
    {
      title: 'Over-Ear Studio Wireless Headphones (15 Units)',
      price: 340,
      originalPrice: 440,
      unit: 'Per Box',
      brand: 'AeroAudio',
      colors: ['Black', 'Silver', 'Bronze'],
      quantityKg: 8,
      minimalQuantity: 2,
      shortDescription: 'Active noise cancelling headphones with plush earcups.',
      description: 'Bluetooth 5.3 + AUX dual mode, foldable aluminum hinges, ideal for electronics wholesalers and corporate gifting.',
      categoryId: categories['Electronics'].id,
      sellerId: shop2.id,
      thumbnail: IMG.pHeadphones,
      pictures: [IMG.pHeadphones, IMG.pEarbuds],
      status: 'approved' as const,
      viewsCount: 97,
    },
    {
      title: 'Minimalist Analog Wristwatches (25 Pcs)',
      price: 260,
      originalPrice: 340,
      unit: 'Per Box',
      brand: 'ChronoCraft',
      colors: ['Silver', 'Rose Gold', 'Black'],
      quantityKg: 6,
      minimalQuantity: 3,
      shortDescription: 'Stainless steel case with sapphire-coated mineral glass.',
      description: 'Japanese quartz movement, 5ATM water resistance, leather straps included in individual gift boxes.',
      categoryId: categories['Accessories'].id,
      sellerId: shop1.id,
      thumbnail: IMG.pWatch,
      pictures: [IMG.pWatch, IMG.pSmartwatch],
      status: 'approved' as const,
      viewsCount: 143,
    },
    {
      title: 'AMOLED Fitness Smartwatches Bulk Pack (20 Units)',
      price: 420,
      originalPrice: 540,
      unit: 'Per Box',
      brand: 'PulseFit',
      colors: ['Midnight', 'Titanium', 'Sand'],
      quantityKg: 5,
      minimalQuantity: 2,
      shortDescription: 'Heart rate, SpO2, GPS tracking & 10-day battery life.',
      description: 'Compatible with iOS and Android. Supports custom watch faces and bulk logo boot screen.',
      categoryId: categories['Electronics'].id,
      sellerId: shop2.id,
      thumbnail: IMG.pSmartwatch,
      pictures: [IMG.pSmartwatch, IMG.pWatch],
      status: 'approved' as const,
      viewsCount: 112,
    },
    {
      title: 'Insulated Stainless Steel Water Bottles (40 Pcs)',
      price: 155,
      originalPrice: 210,
      unit: 'Per Box',
      brand: 'HydroBulk',
      colors: ['Ocean Blue', 'Matte Black', 'Sage Green'],
      quantityKg: 14,
      minimalQuantity: 5,
      shortDescription: 'BPA-free 750ml double-wall vacuum flasks.',
      description: 'Keeps beverages cold for 24h or hot for 12h. Laser engraving available for corporate orders.',
      categoryId: categories['Home & Kitchen'].id,
      sellerId: shop1.id,
      thumbnail: IMG.pBottle,
      pictures: [IMG.pBottle],
      status: 'approved' as const,
      viewsCount: 73,
    },
    {
      title: 'Modern Architectural Desk Lamps (12 Units)',
      price: 195,
      originalPrice: null,
      unit: 'Per Box',
      brand: 'LumaHome',
      colors: ['Warm White', 'Matte Black'],
      quantityKg: 11,
      minimalQuantity: 3,
      shortDescription: 'LED touch-dimmable minimalist aluminum desk lamps.',
      description: '3 color temperature modes, energy-efficient 12W LED, ideal for hospitality, offices, and home decor retailers.',
      categoryId: categories['Home & Kitchen'].id,
      sellerId: shop2.id,
      thumbnail: IMG.pLamp,
      pictures: [IMG.pLamp],
      status: 'approved' as const,
      viewsCount: 54,
    },
    {
      title: 'Performance Running Sneakers Wholesale (18 Pairs)',
      price: 390,
      originalPrice: 495,
      unit: 'Per Box',
      brand: 'StridePro',
      colors: ['Crimson Red', 'Obsidian', 'Arctic White'],
      quantityKg: 16,
      minimalQuantity: 2,
      shortDescription: 'Breathable knit upper with shock-absorbing EVA midsole.',
      description: 'Assorted EU sizes 39–45 per carton. Lightweight athletic shoes ready for retail distribution.',
      categoryId: categories['Footwear'].id,
      sellerId: shop2.id,
      thumbnail: IMG.pSneaker,
      pictures: [IMG.pSneaker],
      status: 'approved' as const,
      viewsCount: 168,
    },
    {
      title: 'Full-Grain Leather Tote Bags (10 Pcs)',
      price: 480,
      originalPrice: 600,
      unit: 'Per Box',
      brand: 'Atelier Leather',
      colors: ['Cognac', 'Espresso', 'Black'],
      quantityKg: 12,
      minimalQuantity: 2,
      shortDescription: 'Handcrafted vegetable-tanned leather work totes.',
      description: 'Fits 15-inch laptops with brass zippers and cotton twill lining. Dust bags included.',
      categoryId: categories['Accessories'].id,
      sellerId: shop1.id,
      thumbnail: IMG.pBag,
      pictures: [IMG.pBag],
      status: 'approved' as const,
      viewsCount: 64,
    },
    {
      title: 'Polarized UV400 Sunglasses Assortment (60 Pcs)',
      price: 135,
      originalPrice: 185,
      unit: 'Per Box',
      brand: 'SolRay',
      colors: ['Tortoise', 'Jet Black', 'Gold'],
      quantityKg: 4,
      minimalQuantity: 5,
      shortDescription: 'Trendy acetate frames with polarized UV400 lenses.',
      description: 'Includes microfiber pouches and counter display stand for retail stores.',
      categoryId: categories['Accessories'].id,
      sellerId: shop1.id,
      thumbnail: IMG.pSunglasses,
      pictures: [IMG.pSunglasses],
      status: 'approved' as const,
      viewsCount: 81,
    },
    {
      title: 'Botanical Skincare Serum Gift Sets (30 Sets)',
      price: 275,
      originalPrice: null,
      unit: 'Per Box',
      brand: 'PureGlow',
      colors: ['Standard'],
      quantityKg: 9,
      minimalQuantity: 4,
      shortDescription: 'Vitamin C + Hyaluronic Acid dropper sets in retail box.',
      description: 'Dermatologically tested, cruelty-free skincare sets ready for spa, salon, and online resale.',
      categoryId: categories['Beauty & Care'].id,
      sellerId: shop2.id,
      thumbnail: IMG.pSkincare,
      pictures: [IMG.pSkincare],
      status: 'approved' as const,
      viewsCount: 59,
    },
    // Pending products for Seller Pending List & Admin Product Request
    {
      title: 'Eco TPE Non-Slip Yoga Mats (24 Units)',
      price: 220,
      originalPrice: 280,
      unit: 'Per Box',
      brand: 'ZenFlex',
      colors: ['Teal', 'Lavender', 'Charcoal'],
      quantityKg: 20,
      minimalQuantity: 3,
      shortDescription: '6mm thick eco-friendly alignment yoga mats.',
      description: 'Includes carrying straps. Ideal for gyms, studios, and fitness wholesalers.',
      categoryId: categories['Sports & Field'].id,
      sellerId: shop1.id,
      thumbnail: IMG.pYoga,
      pictures: [IMG.pYoga],
      status: 'pending' as const,
      viewsCount: 4,
    },
    {
      title: 'Genuine Leather Biker Jackets (8 Pcs)',
      price: 560,
      originalPrice: null,
      unit: 'Per Box',
      brand: 'MotoCraft',
      colors: ['Black', 'Dark Brown'],
      quantityKg: 14,
      minimalQuantity: 2,
      shortDescription: 'Heavy-duty sheepskin jackets with YKK hardware.',
      description: 'Custom sizing run available for boutique fashion buyers.',
      categoryId: categories['Fashion'].id,
      sellerId: shop1.id,
      thumbnail: IMG.pJacket,
      pictures: [IMG.pJacket],
      status: 'pending' as const,
      viewsCount: 2,
    },
  ];

  const createdProducts: Array<{ id: string }> = [];
  for (const data of productData) {
    createdProducts.push(await prisma.product.create({ data }));
  }

  // 6. Sample Product Views (populates Seller Dashboard Chart & Recent Viewing Users)
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  await prisma.productView.createMany({
    data: [
      { productId: createdProducts[0].id, viewerId: buyer.id, createdAt: new Date(now - 1 * dayMs) },
      { productId: createdProducts[1].id, viewerId: buyer.id, createdAt: new Date(now - 2 * dayMs) },
      { productId: createdProducts[4].id, viewerId: buyer.id, createdAt: new Date(now - 3 * dayMs) },
      { productId: createdProducts[0].id, viewerId: seller2User.id, createdAt: new Date(now - 5 * dayMs) },
      { productId: createdProducts[6].id, viewerId: buyer.id, createdAt: new Date(now - 9 * dayMs) },
      { productId: createdProducts[0].id, viewerId: buyer.id, createdAt: new Date(now - 15 * dayMs) },
      { productId: createdProducts[1].id, viewerId: seller2User.id, createdAt: new Date(now - 20 * dayMs) },
    ],
  });

  // 7. Sample Wishlist items for Demo Buyer
  await prisma.wishlist.createMany({
    data: [
      { userId: buyer.id, productId: createdProducts[0].id },
      { userId: buyer.id, productId: createdProducts[2].id },
      { userId: buyer.id, productId: createdProducts[8].id },
    ],
  });

  // 8. Sample Chat Conversation & Messages
  const conv = await prisma.conversation.create({
    data: {
      buyerId: buyer.id,
      sellerId: sellerUser.id,
      productId: createdProducts[0].id,
      lastMessageAt: new Date(now - 60 * 60 * 1000),
    },
  });
  await prisma.message.createMany({
    data: [
      {
        conversationId: conv.id,
        senderId: buyer.id,
        content: 'Hi! Can you offer a better price for 20 boxes of the Organic Cotton T-Shirts?',
        createdAt: new Date(now - 2 * 60 * 60 * 1000),
        isRead: true,
      },
      {
        conversationId: conv.id,
        senderId: sellerUser.id,
        content: 'Hello Daniel! For 20 boxes we can drop the price to $162/box including custom neck labels.',
        createdAt: new Date(now - 60 * 60 * 1000),
        isRead: false,
      },
    ],
  });

  // 9. Sample Contact Support & Notifications
  await prisma.contactSupport.deleteMany();
  await prisma.contactSupport.createMany({
    data: [
      {
        name: 'Sophia Patel',
        email: 'sophia@retailbridge.com',
        phone: '+44 20 7946 0192',
        message: 'We are looking to verify our UK distribution business and onboard 120+ SKUs this quarter.',
        isRead: false,
      },
      {
        name: 'David Kim',
        email: 'david.kim@seoultech.kr',
        phone: '+82 2 555 0149',
        message: 'Can you help confirm estimated review time for our Trade License documents?',
        isRead: true,
      },
    ],
  });

  await prisma.notification.deleteMany();
  await prisma.notification.createMany({
    data: [
      {
        userId: sellerUser.id,
        type: 'new_message',
        title: 'New Message from Daniel Brooks',
        message: 'Can you offer a better price for 20 boxes?',
        link: `/seller/messages?conversationId=${conv.id}`,
      },
      {
        userId: admin.id,
        type: 'new_seller_request',
        title: 'New Shop Verification Request',
        message: 'Sunrise Apparel Exports submitted KYC documents for review.',
        link: '/verifications',
      },
      {
        userId: admin.id,
        type: 'new_product_request',
        title: '2 Pending Product Requests',
        message: 'Eco TPE Yoga Mats and Leather Biker Jackets await approval.',
        link: '/products',
      },
    ],
  });

  console.log('Rich dynamic seed completed successfully!');
  console.log(`  Admin:  ${admin.email} / ${adminPassword}`);
  console.log(`  Seller: ${sellerUser.email} / ${sellerPassword} (Verified: Global Trade Hub)`);
  console.log(`  Buyer:  ${buyer.email} / ${buyerPassword}`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
