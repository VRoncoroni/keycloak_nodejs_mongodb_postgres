import mongoose from 'mongoose';

/** Maximum number of items a single list may hold. */
export const MAX_ITEMS = 500;

/** Maximum length (in characters) of a single item. */
export const MAX_ITEM_LENGTH = 200;

const userSchema = new mongoose.Schema(
  {
    // Keycloak subject (`sub` claim) of the owner of the list.
    userId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
    },
    itemList: {
      type: [{ type: String, trim: true, maxlength: MAX_ITEM_LENGTH }],
      default: [],
    },
  },
  { timestamps: true },
);

const User = mongoose.model('User', userSchema);

export default User;
