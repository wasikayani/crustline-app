// server/data/menuItems.js
// A3 – demo menu for "Hearth & Slice" (a made-up pizzeria brand used for the demo).
// Prices are in US dollars. Photos are placeholder images (not the real shop's photos).
// MongoDB creates the _id for each item automatically.

const img = (id) => `https://images.unsplash.com/photo-${id}?w=600&q=80&auto=format&fit=crop`;

module.exports = [
  // ---------- Pizzas ----------
  { name: 'Classic Pepperoni Pizza', description: '14" hand-tossed pie with cup-and-char pepperoni and whole-milk mozzarella.', price: 16.99, category: 'Pizzas', image: img('1628840042765-356cda07504e'), isSpecial: true, isAvailable: true, rating: 4.9, prepTime: 18 },
  { name: 'Margherita Pizza', description: '14" pie with San Marzano tomato sauce, fresh mozzarella and basil.', price: 14.99, category: 'Pizzas', image: img('1574071318508-1cdbab80d002'), isSpecial: false, isAvailable: true, rating: 4.7, prepTime: 16 },
  { name: 'Supreme Pizza', description: 'Sausage, pepperoni, green peppers, onions, mushrooms and black olives.', price: 19.99, category: 'Pizzas', image: img('1513104890138-7c749659a591'), isSpecial: false, isAvailable: true, rating: 4.8, prepTime: 20 },
  { name: 'White Garlic Ricotta Pizza', description: 'Garlic oil base, ricotta, mozzarella and a sprinkle of Romano – no red sauce.', price: 17.99, category: 'Pizzas', image: img('1565299624946-b28f40a0ae38'), isSpecial: true, isAvailable: true, rating: 4.8, prepTime: 18 },
  { name: 'BBQ Chicken Pizza', description: 'Smoky BBQ sauce, grilled chicken, red onion, bacon and mozzarella.', price: 18.99, category: 'Pizzas', image: img('1637438333503-5e218b937aef'), isSpecial: false, isAvailable: true, rating: 4.6, prepTime: 20 },
  { name: 'Sicilian Sheet Pizza', description: 'Thick, crispy square-cut party pizza – 24 slices, feeds the whole family.', price: 22.99, category: 'Pizzas', image: img('1594007654729-407eedc4be65'), isSpecial: false, isAvailable: true, rating: 4.7, prepTime: 25 },

  // ---------- Sides ----------
  { name: 'Garlic Knots (6)', description: 'Fresh dough knots brushed with garlic butter and parmesan, with marinara.', price: 5.99, category: 'Sides', image: img('1600555379765-f82335a7b1b0'), isSpecial: false, isAvailable: true, rating: 4.7, prepTime: 8 },
  { name: 'Mozzarella Sticks (6)', description: 'Golden fried mozzarella with a side of warm marinara.', price: 8.99, category: 'Sides', image: img('1548340748-6d2b7d7da280'), isSpecial: false, isAvailable: true, rating: 4.5, prepTime: 8 },
  { name: 'Seasoned Fries', description: 'Crispy fries with our house seasoning.', price: 4.99, category: 'Sides', image: img('1518013431117-eb1465fa5752'), isSpecial: false, isAvailable: true, rating: 4.4, prepTime: 7 },
  { name: 'Caesar Salad', description: 'Romaine, parmesan, croutons and creamy Caesar dressing.', price: 9.99, category: 'Sides', image: img('1550304943-4f24f54ddde9'), isSpecial: false, isAvailable: true, rating: 4.3, prepTime: 6 },

  // ---------- Wings ----------
  { name: 'Buffalo Wings (10)', description: 'Bone-in wings tossed in classic buffalo sauce, with ranch or blue cheese.', price: 14.99, category: 'Wings', image: img('1608039755401-742074f0548d'), isSpecial: true, isAvailable: true, rating: 4.8, prepTime: 15 },
  { name: 'Garlic Parmesan Wings (10)', description: 'Bone-in wings in garlic butter and parmesan.', price: 14.99, category: 'Wings', image: img('1567620832903-9fc6debc209f'), isSpecial: false, isAvailable: true, rating: 4.6, prepTime: 15 },
  { name: 'Boneless Bites', description: 'Crispy boneless chicken bites with your choice of sauce.', price: 11.99, category: 'Wings', image: img('1562967914-608f82629710'), isSpecial: false, isAvailable: true, rating: 4.4, prepTime: 12 },

  // ---------- Desserts ----------
  { name: 'New York Cheesecake', description: 'Creamy baked cheesecake with a graham cracker crust.', price: 6.99, category: 'Desserts', image: img('1533134242443-d4fd215305ad'), isSpecial: false, isAvailable: true, rating: 4.7, prepTime: 3 },
  { name: 'Fudge Brownie', description: 'Warm double-chocolate brownie.', price: 4.99, category: 'Desserts', image: img('1588539543889-20cc7ce4df55'), isSpecial: false, isAvailable: true, rating: 4.5, prepTime: 3 },
  { name: 'Cannoli (2)', description: 'Crisp shells filled with sweet ricotta and chocolate chips.', price: 5.49, category: 'Desserts', image: img('1578985545062-69928b1d9587'), isSpecial: false, isAvailable: false, rating: 4.6, prepTime: 3 },

  // ---------- Drinks ----------
  { name: '2-Liter Soda', description: 'Coke, Diet Coke, Sprite or Root Beer.', price: 3.99, category: 'Drinks', image: img('1622483767028-3f66f32aef97'), isSpecial: false, isAvailable: true, rating: 4.4, prepTime: 1 },
  { name: 'Fresh Lemonade', description: 'House-made lemonade with fresh lemons and mint.', price: 2.99, category: 'Drinks', image: img('1633807187088-90f58cb2048b'), isSpecial: false, isAvailable: true, rating: 4.5, prepTime: 2 },
];
