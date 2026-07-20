import { Schema, model, Document } from "mongoose";
import { ACCOUNT_TYPES, AccountType } from "../config/constants";

export interface IContributionRoom extends Document {
  accountType: AccountType;
  year: number;
  annualLimit: number;
  cumulativeRoom: number;
  createdAt: Date;
  updatedAt: Date;
}

const ContributionRoomSchema = new Schema<IContributionRoom>(
  {
    accountType: { type: String, enum: ACCOUNT_TYPES, required: true },
    year: { type: Number, required: true, min: 1900 },
    annualLimit: { type: Number, required: true, min: 0 },
    cumulativeRoom: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

ContributionRoomSchema.index({ accountType: 1, year: 1 }, { unique: true });

export const ContributionRoom = model<IContributionRoom>(
  "ContributionRoom",
  ContributionRoomSchema
);
