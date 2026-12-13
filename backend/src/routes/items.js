import { Router } from 'express';
import { trusted } from 'mongoose';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import User, { MAX_ITEM_LENGTH, MAX_ITEMS } from '../models/user.js';

const addItemBody = z.object({
  item: z
    .string({ error: 'item must be a string' })
    .trim()
    .min(1, 'item must not be empty')
    .max(MAX_ITEM_LENGTH, `item must be at most ${MAX_ITEM_LENGTH} characters`),
});

const indexParam = z.coerce
  .number({ error: 'index must be a number' })
  .int('index must be an integer')
  .min(0, 'index must be positive')
  .max(MAX_ITEMS - 1, 'Index out of bounds');

/** Formats a zod error as a single human readable message. */
function validationError(error) {
  return new HttpError(400, error.issues.map((issue) => issue.message).join(', '));
}

/** Throws a 404 if the current user has not initialised its list yet. */
async function assertListExists(userId) {
  const exists = await User.exists({ userId });
  if (!exists) {
    throw new HttpError(404, 'List not found: initialise it first');
  }
}

/**
 * Routes managing the item list of the authenticated user.
 * Every handler expects `req.user` to be set by the authentication middleware.
 */
export function createItemsRouter() {
  const router = Router();

  // Create the list of the current user. Idempotent: 201 when created, 200 when it already exists.
  router.put('/', async (req, res) => {
    const userId = req.user.id;
    let created;
    try {
      const result = await User.updateOne(
        { userId },
        { $setOnInsert: { userId, itemList: [] } },
        { upsert: true },
      );
      created = result.upsertedCount === 1;
    } catch (error) {
      // Two concurrent upserts: the unique index rejected the second one.
      if (error?.code !== 11000) throw error;
      created = false;
    }
    const user = await User.findOne({ userId }, { itemList: 1 }).lean();
    res.status(created ? 201 : 200).json({
      message: created ? 'List created' : 'List already exists',
      items: user.itemList,
    });
  });

  router.get('/items', async (req, res) => {
    const user = await User.findOne({ userId: req.user.id }, { itemList: 1 }).lean();
    if (!user) {
      throw new HttpError(404, 'List not found: initialise it first');
    }
    res.json({ message: 'List retrieved', items: user.itemList });
  });

  router.post('/items', async (req, res) => {
    const parsed = addItemBody.safeParse(req.body ?? {});
    if (!parsed.success) throw validationError(parsed.error);
    const userId = req.user.id;

    // Atomic append, only if the list is not full yet. `trusted` opts this server-side operator
    // out of the global `sanitizeFilter` protection.
    const user = await User.findOneAndUpdate(
      { userId, [`itemList.${MAX_ITEMS - 1}`]: trusted({ $exists: false }) },
      { $push: { itemList: parsed.data.item } },
      { returnDocument: 'after', projection: { itemList: 1 }, runValidators: true },
    ).lean();

    if (!user) {
      await assertListExists(userId);
      throw new HttpError(409, `The list cannot hold more than ${MAX_ITEMS} items`);
    }
    res.status(201).json({ message: 'Item added', items: user.itemList });
  });

  router.delete('/items/:index', async (req, res) => {
    const parsed = indexParam.safeParse(req.params.index);
    if (!parsed.success) throw validationError(parsed.error);
    const index = parsed.data;
    const userId = req.user.id;

    // Atomic removal of the element at `index` (aggregation pipeline update), only if it exists.
    const user = await User.findOneAndUpdate(
      { userId, [`itemList.${index}`]: trusted({ $exists: true }) },
      [
        {
          $set: {
            itemList: {
              $concatArrays: [
                { $slice: ['$itemList', index] },
                { $slice: ['$itemList', index + 1, MAX_ITEMS] },
              ],
            },
          },
        },
      ],
      { returnDocument: 'after', projection: { itemList: 1 }, updatePipeline: true },
    ).lean();

    if (!user) {
      await assertListExists(userId);
      throw new HttpError(404, 'Index out of bounds');
    }
    res.json({ message: 'Item removed', items: user.itemList });
  });

  return router;
}
