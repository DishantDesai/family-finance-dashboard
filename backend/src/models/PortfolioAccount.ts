import { Schema, model, Document } from "mongoose";

export type PortfolioAccountType = "registered" | "gic" | "savings";
export type PortfolioOwner = "Dishant" | "Jhanvi";
export type RegisteredSubtype = "TFSA" | "RRSP" | "FHSA";
export type GICStatus = "active" | "matured" | "redeemed";

export interface GICDetails {
  principal: number;
  interestRate: number; // annual %
  termMonths: number;
  startDate: Date;
  maturityDate: Date;
  autoRenew: boolean;
  status: GICStatus;
}

export interface IPortfolioAccount extends Document {
  type: PortfolioAccountType;
  owner: PortfolioOwner;
  name: string;
  institution?: string;
  accountSubtype?: RegisteredSubtype; // only for registered
  gic?: GICDetails; // only for type==='gic'
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const GICDetailsSchema = new Schema<GICDetails>(
  {
    principal: { type: Number, required: true, min: 0 },
    interestRate: { type: Number, required: true, min: 0 },
    termMonths: { type: Number, required: true, min: 1 },
    startDate: { type: Date, required: true },
    maturityDate: { type: Date, required: true },
    autoRenew: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["active", "matured", "redeemed"],
      default: "active",
    },
  },
  { _id: false }
);

const PortfolioAccountSchema = new Schema<IPortfolioAccount>(
  {
    type: {
      type: String,
      enum: ["registered", "gic", "savings"],
      required: true,
    },
    owner: { type: String, enum: ["Dishant", "Jhanvi"], required: true },
    name: { type: String, required: true },
    institution: { type: String },
    accountSubtype: { type: String, enum: ["TFSA", "RRSP", "FHSA"] },
    gic: { type: GICDetailsSchema },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

PortfolioAccountSchema.index({ type: 1, owner: 1 });

export const PortfolioAccount = model<IPortfolioAccount>(
  "PortfolioAccount",
  PortfolioAccountSchema
);
