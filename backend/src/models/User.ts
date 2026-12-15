import { Schema, model, Document } from "mongoose";
import { withMemoryFallback } from "../config/memoryModel";

export interface IUser extends Document {
  userId: string;
  displayName: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    displayName: {
      type: String,
      default: "Anonymous User",
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      lowercase: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const RealUser = model<IUser>("User", userSchema);
export const User = withMemoryFallback(RealUser, "users", (d) => ({
  displayName: "Anonymous User",
  ...d,
}));

