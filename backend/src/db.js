import mongoose from 'mongoose';

// Strip query selectors ($gt, $ne...) from user supplied filters: defence against NoSQL injection.
mongoose.set('sanitizeFilter', true);

/**
 * Opens the MongoDB connection used by the Mongoose models.
 *
 * @param {string} uri MongoDB connection string.
 * @param {import('pino').Logger} [logger]
 */
export async function connectDatabase(uri, logger) {
  mongoose.connection.on('disconnected', () => logger?.warn('MongoDB disconnected'));
  mongoose.connection.on('reconnected', () => logger?.info('MongoDB reconnected'));
  mongoose.connection.on('error', (err) => logger?.error({ err }, 'MongoDB error'));

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  logger?.info('Connected to MongoDB');
  return mongoose.connection;
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}

/** True when the Mongoose connection is open. */
export function isDatabaseReady() {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}
