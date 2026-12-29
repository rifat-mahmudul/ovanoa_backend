import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL as string,
});
const prisma = new PrismaClient({ adapter });

/**
 * Production-safe seed script that creates ONLY core accounts (Admin, optional Seller, optional Buyer)
 * without adding any demo/fake products, banners, or messages.
 *
 * Usage:
 *   SEED_ADMIN_EMAIL=admin@ovanoa.com SEED_ADMIN_PASSWORD='StrongPassword!' \
 *   SEED_SELLER_EMAIL=seller@ovanoa.com SEED_SELLER_PASSWORD='StrongPassword!' \
 *   SEED_BUYER_EMAIL=buyer@ovanoa.com SEED_BUYER_PASSWORD='StrongPassword!' \
 *   npm run seed:accounts
 */
async function main() {
  const saltRounds = Math.max(Number(process.env.BCRYPT_SALT_ROUNDS) || 12, 10);

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@ovanoa.com')
    .trim()
    .toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  const sellerEmail = (process.env.SEED_SELLER_EMAIL || 'seller@ovanoa.com')
    .trim()
    .toLowerCase();
  const sellerPassword = process.env.SEED_SELLER_PASSWORD;
  const sellerShopName = process.env.SEED_SELLER_SHOP || 'Ovanoa Official Shop';

  const buyerEmail = (process.env.SEED_BUYER_EMAIL || 'buyer@ovanoa.com')
    .trim()
    .toLowerCase();
  const buyerPassword = process.env.SEED_BUYER_PASSWORD;

  if (process.env.NODE_ENV === 'production' && !adminPassword) {
    throw new Error(
      'In production, SEED_ADMIN_PASSWORD must be provided explicitly.',
    );
  }

  const finalAdminPw = adminPassword || 'Admin@123456';
  const finalSellerPw = sellerPassword || 'Seller@123456';
  const finalBuyerPw = buyerPassword || 'Buyer@123456';

  const [adminHash, sellerHash, buyerHash] = await Promise.all([
    bcrypt.hash(finalAdminPw, saltRounds),
    bcrypt.hash(finalSellerPw, saltRounds),
    bcrypt.hash(finalBuyerPw, saltRounds),
  ]);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      role: 'admin',
      isVerified: true,
      isBlocked: false,
      password: adminHash,
    },
    create: {
      email: adminEmail,
      firstName: 'Admin',
      lastName: 'Ovanoa',
      username: 'admin',
      password: adminHash,
      role: 'admin',
      activeMode: 'buyer',
      isVerified: true,
    },
  });

  if (process.env.NODE_ENV !== 'production' || sellerPassword) {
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
        firstName: 'Store',
        lastName: 'Seller',
        password: sellerHash,
        role: 'seller',
        activeMode: 'seller',
        isVerified: true,
      },
    });

    await prisma.seller.upsert({
      where: { sellerId: sellerUser.id },
      update: {},
      create: {
        sellerId: sellerUser.id,
        shopName: sellerShopName,
        discription: 'Verified seller account on Ovanoa.',
        sellerStatus: 'approved',
      },
    });
    console.log(`Seeded seller: ${sellerEmail}`);
  }

  if (process.env.NODE_ENV !== 'production' || buyerPassword) {
    await prisma.user.upsert({
      where: { email: buyerEmail },
      update: {
        isVerified: true,
        isBlocked: false,
        password: buyerHash,
      },
      create: {
        email: buyerEmail,
        firstName: 'Demo',
        lastName: 'Buyer',
        password: buyerHash,
        role: 'buyer',
        activeMode: 'buyer',
        isVerified: true,
      },
    });
    console.log(`Seeded buyer:  ${buyerEmail}`);
  }

  console.log(`Seeded admin:  ${adminEmail}`);
  console.log('Accounts seed complete!');
}

main()
  .catch((err) => {
    console.error('Accounts seed failed:', err.message || err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
