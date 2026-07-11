import { PrismaClient, CouponType, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const FABRICS = ['Lawn', 'Chiffon', 'Cotton', 'Silk', 'Georgette', 'Khaddar'];

// Real clothing/fabric photographs (verified, permanently hosted on Wikimedia
// Commons) used in place of random stock placeholders, grouped by garment type.
const IMG = {
  dress: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f6/Afternoon_ensemble_MET_63.212a-b_CP4.jpg/1280px-Afternoon_ensemble_MET_63.212a-b_CP4.jpg',
  sundress: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7d/A_Woman_in_a_Red_Sundress.jpg/1280px-A_Woman_in_a_Red_Sundress.jpg',
  cocktailDress: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/89/Cocktail_Party_At_The_Imperial_Hotel_March_13%2C_1961_%28Tokyo%2C_Japan%29_%28496610682%29.jpg/1280px-Cocktail_Party_At_The_Imperial_Hotel_March_13%2C_1961_%28Tokyo%2C_Japan%29_%28496610682%29.jpg',
  ballGown: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Ball_gown_MET_DP348337.jpg/1280px-Ball_gown_MET_DP348337.jpg',
  eveningGown: 'https://upload.wikimedia.org/wikipedia/commons/c/c8/Maria_Grazia_Cucinotta_-_nicogenin_-_66%C3%A8me_Festival_de_Venise_%28Mostra%29_2.jpg',
  abaya: 'https://upload.wikimedia.org/wikipedia/commons/1/11/Islamic_Clothing_Abaya.jpg',
  hijab: 'https://upload.wikimedia.org/wikipedia/commons/8/8c/Hijab_Niqab_Muslim_Veil.jpg',
  kurta: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/31/Kurta_traditional_front_sandalwood_buttons.jpg/1280px-Kurta_traditional_front_sandalwood_buttons.jpg',
  shalwarKameez: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e2/Schoolgirls_in_Shalwar_Kameez%2C_Abbotabad_Pakistan_-_UK_International_Development.jpg/1280px-Schoolgirls_in_Shalwar_Kameez%2C_Abbotabad_Pakistan_-_UK_International_Development.jpg',
  weaving: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7c/Weaving_jamdani_at_BSCIC_Jamdani_palli%2C_Narayanganj_113.jpg/1280px-Weaving_jamdani_at_BSCIC_Jamdani_palli%2C_Narayanganj_113.jpg',
  rawSilk: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2e/Silk_raw_01a.jpg/1280px-Silk_raw_01a.jpg',
  scarf: 'https://upload.wikimedia.org/wikipedia/commons/9/90/100%25_Kaschmir_Wolle_vonk_kaschmirprodukte.de.jpg',
} as const;

// Category-appropriate image pools; product photo sets cycle through these
// so every product image genuinely depicts the relevant garment/fabric type.
const CATEGORY_IMAGE_POOLS: Record<string, string[]> = {
  casualDresses: [IMG.sundress, IMG.dress, IMG.cocktailDress],
  formalDresses: [IMG.ballGown, IMG.eveningGown, IMG.cocktailDress],
  abayas: [IMG.abaya, IMG.hijab, IMG.abaya],
  kurtis: [IMG.kurta, IMG.kurta, IMG.kurta],
  stitchedSuits: [IMG.shalwarKameez, IMG.shalwarKameez, IMG.dress],
  unstitchedSuits: [IMG.weaving, IMG.rawSilk, IMG.weaving],
  scarves: [IMG.scarf, IMG.hijab, IMG.scarf],
};

function img(poolKey: keyof typeof CATEGORY_IMAGE_POOLS, n: number) {
  const pool = CATEGORY_IMAGE_POOLS[poolKey];
  return pool[(n - 1) % pool.length];
}

async function main() {
  console.log('Seeding database...');

  // ---------- Categories ----------
  const dresses = await prisma.category.create({
    data: { name: 'Dresses', slug: 'dresses', image: IMG.dress },
  });
  const abayas = await prisma.category.create({
    data: { name: 'Abayas', slug: 'abayas', image: img('abayas', 1) },
  });
  const kurtis = await prisma.category.create({
    data: { name: 'Kurtis', slug: 'kurtis', image: img('kurtis', 1) },
  });
  const stitchedSuits = await prisma.category.create({
    data: {
      name: 'Stitched Suits',
      slug: 'stitched-suits',
      image: img('stitchedSuits', 1),
    },
  });
  const unstitchedSuits = await prisma.category.create({
    data: {
      name: 'Unstitched Suits',
      slug: 'unstitched-suits',
      image: img('unstitchedSuits', 1),
    },
  });
  const accessories = await prisma.category.create({
    data: {
      name: 'Accessories',
      slug: 'accessories',
      image: IMG.scarf,
    },
  });

  // Sub-categories
  const casualDresses = await prisma.category.create({
    data: {
      name: 'Casual Dresses',
      slug: 'casual-dresses',
      parentId: dresses.id,
      image: img('casualDresses', 1),
    },
  });
  const formalDresses = await prisma.category.create({
    data: {
      name: 'Formal Dresses',
      slug: 'formal-dresses',
      parentId: dresses.id,
      image: img('formalDresses', 1),
    },
  });
  const scarves = await prisma.category.create({
    data: {
      name: 'Scarves & Hijabs',
      slug: 'scarves-hijabs',
      parentId: accessories.id,
      image: img('scarves', 1),
    },
  });

  const categoryPoolKeyById: Record<string, keyof typeof CATEGORY_IMAGE_POOLS> = {
    [casualDresses.id]: 'casualDresses',
    [formalDresses.id]: 'formalDresses',
    [abayas.id]: 'abayas',
    [kurtis.id]: 'kurtis',
    [stitchedSuits.id]: 'stitchedSuits',
    [unstitchedSuits.id]: 'unstitchedSuits',
    [scarves.id]: 'scarves',
  };

  // ---------- Products ----------
  type ProductSeed = {
    name: string;
    slug: string;
    description: string;
    price: number;
    discountPrice?: number;
    fabric: string;
    sizes: string[];
    colors: string[];
    stock: number;
    occasion?: string;
    categoryId: string;
    isFeatured?: boolean;
  };

  const sizesFull = ['XS', 'S', 'M', 'L', 'XL'];

  const products: ProductSeed[] = [
    {
      name: 'Embroidered Lawn Maxi Dress',
      slug: 'embroidered-lawn-maxi-dress',
      description:
        'A flowing lawn maxi dress with intricate thread embroidery on the neckline, perfect for daytime gatherings.',
      price: 4500,
      discountPrice: 3800,
      fabric: 'Lawn',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Maroon', 'Navy'],
      stock: 40,
      occasion: 'Casual',
      categoryId: casualDresses.id,
      isFeatured: true,
    },
    {
      name: 'Chiffon Evening Gown',
      slug: 'chiffon-evening-gown',
      description:
        'Elegant floor-length chiffon gown with delicate layering, designed for formal evening events.',
      price: 8900,
      fabric: 'Chiffon',
      sizes: ['S', 'M', 'L'],
      colors: ['Emerald', 'Black'],
      stock: 25,
      occasion: 'Formal',
      categoryId: formalDresses.id,
      isFeatured: true,
    },
    {
      name: 'Cotton Summer Shirt Dress',
      slug: 'cotton-summer-shirt-dress',
      description:
        'Breathable cotton shirt dress with a relaxed fit, ideal for warm weather days.',
      price: 3200,
      fabric: 'Cotton',
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      colors: ['White', 'Sky Blue'],
      stock: 55,
      occasion: 'Casual',
      categoryId: casualDresses.id,
    },
    {
      name: 'Silk Party Dress',
      slug: 'silk-party-dress',
      description:
        'Luxurious silk party dress featuring a fitted bodice and A-line skirt.',
      price: 9800,
      discountPrice: 8500,
      fabric: 'Silk',
      sizes: ['S', 'M', 'L'],
      colors: ['Wine', 'Gold'],
      stock: 18,
      occasion: 'Party',
      categoryId: formalDresses.id,
    },
    {
      name: 'Classic Black Abaya',
      slug: 'classic-black-abaya',
      description:
        'Timeless nida abaya with a modest silhouette and subtle button detailing down the front.',
      price: 5200,
      fabric: 'Nida',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Black'],
      stock: 60,
      occasion: 'Everyday',
      categoryId: abayas.id,
      isFeatured: true,
    },
    {
      name: 'Embellished Kaftan Abaya',
      slug: 'embellished-kaftan-abaya',
      description:
        'Flowing kaftan-style abaya adorned with hand-sewn beadwork along the sleeves.',
      price: 7600,
      fabric: 'Georgette',
      sizes: ['M', 'L', 'XL'],
      colors: ['Black', 'Charcoal'],
      stock: 22,
      occasion: 'Formal',
      categoryId: abayas.id,
    },
    {
      name: 'Everyday Cotton Abaya',
      slug: 'everyday-cotton-abaya',
      description:
        'Lightweight cotton abaya designed for daily comfort without compromising modesty.',
      price: 4100,
      fabric: 'Cotton',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Black', 'Grey'],
      stock: 48,
      occasion: 'Everyday',
      categoryId: abayas.id,
    },
    {
      name: 'Printed Lawn Kurti',
      slug: 'printed-lawn-kurti',
      description:
        'Vibrant floral-printed lawn kurti with a straight cut, great for everyday wear.',
      price: 2400,
      fabric: 'Lawn',
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      colors: ['Pink', 'Turquoise'],
      stock: 70,
      occasion: 'Casual',
      categoryId: kurtis.id,
      isFeatured: true,
    },
    {
      name: 'Khaddar Winter Kurti',
      slug: 'khaddar-winter-kurti',
      description:
        'Warm khaddar kurti with embroidered borders, tailored for the winter season.',
      price: 3600,
      discountPrice: 2999,
      fabric: 'Khaddar',
      sizes: ['S', 'M', 'L'],
      colors: ['Mustard', 'Rust'],
      stock: 33,
      occasion: 'Winter',
      categoryId: kurtis.id,
    },
    {
      name: 'Chikankari Kurti',
      slug: 'chikankari-kurti',
      description:
        'Hand-embroidered chikankari kurti in fine cotton, a wardrobe essential.',
      price: 4300,
      fabric: 'Cotton',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['White', 'Powder Blue'],
      stock: 27,
      occasion: 'Casual',
      categoryId: kurtis.id,
    },
    {
      name: 'Silk Kurti with Palazzo',
      slug: 'silk-kurti-with-palazzo',
      description:
        'Two-piece silk kurti and palazzo set with contrast embroidery.',
      price: 6100,
      fabric: 'Silk',
      sizes: ['S', 'M', 'L'],
      colors: ['Teal', 'Maroon'],
      stock: 20,
      occasion: 'Festive',
      categoryId: kurtis.id,
    },
    {
      name: 'Chiffon 3-Piece Stitched Suit',
      slug: 'chiffon-3-piece-stitched-suit',
      description:
        'Ready-to-wear chiffon 3-piece suit with embellished dupatta, perfect for weddings.',
      price: 12500,
      discountPrice: 10999,
      fabric: 'Chiffon',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Peach', 'Royal Blue'],
      stock: 15,
      occasion: 'Wedding',
      categoryId: stitchedSuits.id,
      isFeatured: true,
    },
    {
      name: 'Lawn 2-Piece Stitched Suit',
      slug: 'lawn-2-piece-stitched-suit',
      description:
        'Comfortable lawn 2-piece stitched suit with digital print shirt and matching trouser.',
      price: 5400,
      fabric: 'Lawn',
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      colors: ['Coral', 'Olive'],
      stock: 45,
      occasion: 'Casual',
      categoryId: stitchedSuits.id,
    },
    {
      name: 'Georgette Stitched Party Suit',
      slug: 'georgette-stitched-party-suit',
      description:
        'Glamorous georgette stitched suit with sequin work, tailored for parties.',
      price: 9500,
      fabric: 'Georgette',
      sizes: ['S', 'M', 'L'],
      colors: ['Black', 'Wine'],
      stock: 19,
      occasion: 'Party',
      categoryId: stitchedSuits.id,
    },
    {
      name: 'Khaddar Unstitched Suit',
      slug: 'khaddar-unstitched-suit',
      description:
        'Premium khaddar unstitched 3-piece suit, ideal for custom tailoring this winter.',
      price: 6800,
      fabric: 'Khaddar',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Brown', 'Charcoal'],
      stock: 38,
      occasion: 'Winter',
      categoryId: unstitchedSuits.id,
      isFeatured: true,
    },
    {
      name: 'Lawn Unstitched Suit - Summer Edition',
      slug: 'lawn-unstitched-suit-summer',
      description:
        'Breathable lawn unstitched suit with digital printed dupatta for the summer collection.',
      price: 4900,
      discountPrice: 4200,
      fabric: 'Lawn',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Yellow', 'Aqua'],
      stock: 50,
      occasion: 'Casual',
      categoryId: unstitchedSuits.id,
    },
    {
      name: 'Silk Unstitched Bridal Suit',
      slug: 'silk-unstitched-bridal-suit',
      description:
        'Opulent silk unstitched suit with heavy embroidery, made for bridal occasions.',
      price: 18500,
      fabric: 'Silk',
      sizes: ['S', 'M', 'L'],
      colors: ['Red', 'Maroon'],
      stock: 10,
      occasion: 'Bridal',
      categoryId: unstitchedSuits.id,
    },
    {
      name: 'Embroidered Chiffon Scarf',
      slug: 'embroidered-chiffon-scarf',
      description:
        'Soft chiffon scarf with delicate embroidered edges, a versatile accessory.',
      price: 1500,
      fabric: 'Chiffon',
      sizes: ['One Size'],
      colors: ['Blush', 'Ivory'],
      stock: 80,
      occasion: 'Everyday',
      categoryId: scarves.id,
    },
    {
      name: 'Printed Cotton Hijab',
      slug: 'printed-cotton-hijab',
      description:
        'Lightweight printed cotton hijab, breathable and easy to style.',
      price: 900,
      fabric: 'Cotton',
      sizes: ['One Size'],
      colors: ['Multicolor'],
      stock: 100,
      occasion: 'Everyday',
      categoryId: scarves.id,
    },
    {
      name: 'Georgette Party Clutch Scarf',
      slug: 'georgette-party-clutch-scarf',
      description:
        'Shimmering georgette scarf with metallic border, perfect finishing touch for evening looks.',
      price: 2100,
      fabric: 'Georgette',
      sizes: ['One Size'],
      colors: ['Gold', 'Silver'],
      stock: 30,
      occasion: 'Party',
      categoryId: scarves.id,
    },
  ];

  const createdProducts: Awaited<
    ReturnType<typeof prisma.product.create>
  >[] = [];
  for (const p of products) {
    const poolKey = categoryPoolKeyById[p.categoryId] ?? 'casualDresses';
    const images = [1, 2, 3].map((n) => img(poolKey, n));
    const created = await prisma.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        description: p.description,
        price: p.price,
        discountPrice: p.discountPrice,
        fabric: p.fabric,
        images,
        sizes: p.sizes,
        colors: p.colors,
        stock: p.stock,
        occasion: p.occasion,
        categoryId: p.categoryId,
        isFeatured: p.isFeatured ?? false,
      },
    });
    createdProducts.push(created);

    // Create 2-3 variants combining size/color
    const variantCount = Math.min(
      3,
      Math.max(2, Math.min(p.sizes.length, p.colors.length) + 1),
    );
    let variantIndex = 0;
    for (let i = 0; i < variantCount; i++) {
      const size = p.sizes[i % p.sizes.length];
      const color = p.colors[i % p.colors.length];
      variantIndex++;
      await prisma.productVariant.create({
        data: {
          productId: created.id,
          size,
          color,
          sku: `${p.slug}-${i}-${size}-${color}`
            .toUpperCase()
            .replace(/\s+/g, '-'),
          stockQty: 10 + variantIndex * 5,
        },
      });
    }
  }

  console.log(`Created ${createdProducts.length} products.`);

  // ---------- Users ----------
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  const admin = await prisma.user.create({
    data: {
      name: 'Ameena Admin',
      email: 'admin@ameenafabrics.com',
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
    },
  });

  const customer1PasswordHash = await bcrypt.hash('Customer@123', 10);
  const customer1 = await prisma.user.create({
    data: {
      name: 'Ayesha Khan',
      email: 'ayesha.khan@example.com',
      passwordHash: customer1PasswordHash,
      role: Role.CUSTOMER,
      addresses: {
        create: {
          fullName: 'Ayesha Khan',
          line1: 'House 12, Street 5, DHA Phase 6',
          city: 'Lahore',
          state: 'Punjab',
          postalCode: '54000',
          country: 'Pakistan',
          phone: '+92-300-1234567',
          isDefault: true,
        },
      },
    },
  });

  const customer2PasswordHash = await bcrypt.hash('Customer@123', 10);
  const customer2 = await prisma.user.create({
    data: {
      name: 'Sana Malik',
      email: 'sana.malik@example.com',
      passwordHash: customer2PasswordHash,
      role: Role.CUSTOMER,
      addresses: {
        create: {
          fullName: 'Sana Malik',
          line1: 'Flat 3B, Clifton Block 4',
          city: 'Karachi',
          state: 'Sindh',
          postalCode: '75600',
          country: 'Pakistan',
          phone: '+92-321-7654321',
          isDefault: true,
        },
      },
    },
  });

  console.log('Created admin and 2 customers.');

  // ---------- Reviews ----------
  const reviewTargets = createdProducts.slice(0, 8);
  const reviewers = [customer1, customer2];
  const sampleComments = [
    'Beautiful fabric quality, exactly as pictured!',
    'Loved the stitching and fit, will order again.',
    'Color was slightly different from the photos but still nice.',
    'Fast delivery and great packaging.',
    'Perfect for the occasion I bought it for.',
  ];

  let reviewCount = 0;
  for (let i = 0; i < reviewTargets.length; i++) {
    const product = reviewTargets[i];
    const reviewer = reviewers[i % reviewers.length];
    await prisma.review.create({
      data: {
        productId: product.id,
        userId: reviewer.id,
        rating: 3 + (i % 3),
        comment: sampleComments[i % sampleComments.length],
      },
    });
    reviewCount++;
  }
  console.log(`Created ${reviewCount} reviews.`);

  // ---------- Coupons ----------
  await prisma.coupon.create({
    data: {
      code: 'WELCOME10',
      type: CouponType.PERCENT,
      value: 10,
      minOrderAmount: 2000,
      isActive: true,
    },
  });
  await prisma.coupon.create({
    data: {
      code: 'FLAT500',
      type: CouponType.FIXED,
      value: 500,
      minOrderAmount: 5000,
      isActive: true,
    },
  });
  await prisma.coupon.create({
    data: {
      code: 'EID25',
      type: CouponType.PERCENT,
      value: 25,
      minOrderAmount: 3000,
      expiresAt: new Date('2026-12-31'),
      isActive: true,
    },
  });
  console.log('Created 3 coupons.');

  console.log('Seeding complete.');
  console.log(`Admin login: ${admin.email} / Admin@123`);
  console.log(`Customer login: ${customer1.email} / Customer@123`);
  console.log(`Customer login: ${customer2.email} / Customer@123`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
