import { Schema, model, Document } from "mongoose";

/**
 * Stores drag-to-reorder widget layout (order + visibility) per grid, so a
 * user opening the app in a new browser gets their saved layout instead of
 * the default. Keyed by `gridKey` (e.g. "dashboard-widget-layout-v1") rather
 * than a fixed singleton, since more than one page may eventually have its
 * own customizable widget grid.
 */
export interface IWidgetLayoutEntry {
  id: string;
  visible: boolean;
}

export interface IWidgetLayout extends Document {
  gridKey: string;
  layout: IWidgetLayoutEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const WidgetLayoutEntrySchema = new Schema<IWidgetLayoutEntry>(
  {
    id: { type: String, required: true },
    visible: { type: Boolean, required: true, default: true },
  },
  { _id: false },
);

const WidgetLayoutSchema = new Schema<IWidgetLayout>(
  {
    gridKey: { type: String, required: true, unique: true },
    layout: { type: [WidgetLayoutEntrySchema], default: [] },
  },
  { timestamps: true },
);

export const WidgetLayout = model<IWidgetLayout>("WidgetLayout", WidgetLayoutSchema);
