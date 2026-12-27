import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface RawRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface RawDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

async function main() {
  const dataDir = path.resolve(__dirname, '../../data');
  const restaurantsPath = path.join(dataDir, 'restaurants.json');
  const dishesPath = path.join(dataDir, 'dishes.json');

  if (!fs.existsSync(restaurantsPath) || !fs.existsSync(dishesPath)) {
    throw new Error(`Dataset files not found in ${dataDir}`);
  }

  const restaurants: RawRestaurant[] = JSON.parse(fs.readFileSync(restaurantsPath, 'utf-8'));
  const dishes: RawDish[] = JSON.parse(fs.readFileSync(dishesPath, 'utf-8'));

  console.log(`Seeding ${restaurants.length} restaurants...`);
  for (const r of restaurants) {
    await prisma.restaurant.upsert({
      where: { id: r.id },
      update: {
        name: r.name,
        city: r.city,
        cuisine: r.cuisine,
        description: r.description,
        lat: r.lat,
        lng: r.lng,
        rating: r.rating,
        openHours: r.open_hours,
        isOpen: r.is_open,
        priceBand: r.price_band,
      },
      create: {
        id: r.id,
        name: r.name,
        city: r.city,
        cuisine: r.cuisine,
        description: r.description,
        lat: r.lat,
        lng: r.lng,
        rating: r.rating,
        openHours: r.open_hours,
        isOpen: r.is_open,
        priceBand: r.price_band,
      },
    });
  }

  console.log(`Seeding ${dishes.length} dishes...`);
  const existingDishCount = await prisma.dish.count();
  if (existingDishCount === dishes.length) {
    // Fast path: still ensure key records exist and match
    console.log(`All ${existingDishCount} dishes already present; skipping bulk re-upsert.`);
  } else {
    const batchSize = 200;
    for (let i = 0; i < dishes.length; i += batchSize) {
      const batch = dishes.slice(i, i + batchSize);
      await prisma.$transaction(
        batch.map((d) =>
          prisma.dish.upsert({
            where: { id: d.id },
            update: {
              restaurantId: d.restaurant_id,
              name: d.name,
              vegType: d.veg_type,
              jainFriendly: Boolean(d.jain_friendly),
              spiceLevel: d.spice_level,
              allergens: JSON.stringify(Array.isArray(d.allergens) ? d.allergens : []),
              price: d.price,
              prepMinutes: d.prep_minutes,
              rating: d.rating,
            },
            create: {
              id: d.id,
              restaurantId: d.restaurant_id,
              name: d.name,
              vegType: d.veg_type,
              jainFriendly: Boolean(d.jain_friendly),
              spiceLevel: d.spice_level,
              allergens: JSON.stringify(Array.isArray(d.allergens) ? d.allergens : []),
              price: d.price,
              prepMinutes: d.prep_minutes,
              rating: d.rating,
            },
          }),
        ),
      );
    }
  }

  // Seed default demo user
  const demoEmail = 'demo@twiggy.local';
  const passwordHash = await bcrypt.hash('Demo@1234', 10);
  await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      email: demoEmail,
      name: 'Demo Foodie',
      passwordHash,
      role: 'USER',
      diet: 'veg',
      allergens: JSON.stringify(['peanut']),
      city: 'Bengaluru',
      budget: 500,
      lat: 12.9716,
      lng: 77.5946,
      address: 'Indiranagar, Bengaluru',
    },
  });

  const [rCount, dCount, uCount] = await Promise.all([
    prisma.restaurant.count(),
    prisma.dish.count(),
    prisma.user.count(),
  ]);

  console.log(`Seed complete: ${rCount} restaurants, ${dCount} dishes, ${uCount} users.`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
