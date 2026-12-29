// This file goes in: /api/checkout.js in your Vercel project
// Handles Stripe checkout session creation

import { PRODUCTS } from '../public/products.js';

const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// Turns the browser's [{ id, quantity }] into Stripe line items. Names and prices
// come from our own catalogue; anything else the browser sends is ignored.
// Returns null if the cart is not something we can sell.
function toLineItems(items) {
  if (!Array.isArray(items) || items.length === 0) return null;

  const quantities = new Map();
  for (const item of items) {
    if (!Number.isInteger(item?.quantity) || item.quantity < 1) return null;
    quantities.set(item.id, (quantities.get(item.id) || 0) + item.quantity);
  }

  const lineItems = [];
  for (const [id, quantity] of quantities) {
    const product = PRODUCTS.find((p) => p.id === id);
    if (!product || quantity > product.stock) return null;
    lineItems.push({
      price_data: {
        currency: 'usd',
        product_data: { name: product.name },
        unit_amount: Math.round(product.price * 100),
      },
      quantity,
    });
  }
  return lineItems;
}

export default async function handler(req, res) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Check if API key exists
  if (!process.env.STRIPE_SECRET_KEY) {
    console.error('ERROR: STRIPE_SECRET_KEY is not set in environment variables');
    return res.status(500).json({ 
      error: 'Server configuration error: Stripe API key not set. Check Vercel environment variables.' 
    });
  }

  try {
    const lineItems = toLineItems(req.body?.items);
    if (!lineItems) {
      return res.status(400).json({ error: 'Invalid cart' });
    }

    // Create Stripe checkout session
const session = await stripe.checkout.sessions.create({
  payment_method_types: ['card'],
  line_items: lineItems,
  mode: 'payment',
  success_url: `${process.env.DOMAIN}/success.html`,
  cancel_url: `${process.env.DOMAIN}/cancel.html`,
  
  shipping_address_collection: {
    allowed_countries: ['US'], 
  },
 
});

    // Send the session URL back to the frontend
    return res.status(200).json({ url: session.url });
  } catch (error) {
    console.error('Stripe error:', error);
    return res.status(500).json({ error: error.message || 'Something went wrong creating the checkout session' });
  }
}

