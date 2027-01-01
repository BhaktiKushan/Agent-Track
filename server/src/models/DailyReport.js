import mongoose from 'mongoose';
import {
  EXTRA_STATUSES,
  MAX_REPORT_COUNT,
  MIN_REPORT_COUNT,
  REPORT_SOURCES,
} from '../config/constants.js';

const countSnapshotSchema = new mongoose.Schema(
  {
    closedNotSent: { type: Number, required: true },
    drafted: { type: Number, required: true },
    approved: { type: Number, required: true },
    sent: { type: Number, required: true },
    approvedNotSent: { type: Number, required: true },
    notApproved: { type: Number, required: true },
    productiveEmails: { type: Number, required: true },
    shortfallEmails: { type: Number, required: true },
    extraEmails: { type: Number, required: true },
    extraStatus: { type: String, enum: EXTRA_STATUSES, required: true },
  },
  { _id: false }
);

const historyEntrySchema = new mongoose.Schema(
  {
    editedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    editedByName: { type: String, required: true },
    editedByRole: { type: String, required: true },
    reason: { type: String, required: true, trim: true },
    editedAt: { type: Date, default: Date.now },
    before: { type: countSnapshotSchema, required: true },
    after: { type: countSnapshotSchema, required: true },
  },
  { _id: false }
);

const countField = {
  type: Number,
  required: true,
  min: MIN_REPORT_COUNT,
  max: MAX_REPORT_COUNT,
  validate: {
    validator: Number.isInteger,
    message: 'Email counts must be whole numbers',
  },
};

const dailyReportSchema = new mongoose.Schema(
  {
    agent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    workDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    closedNotSent: countField,
    drafted: countField,
    approved: countField,
    sent: countField,
    approvedNotSent: countField,
    notApproved: countField,
    isOffDay: { type: Boolean, required: true },
    productiveEmails: { type: Number, required: true, min: 0 },
    shortfallEmails: { type: Number, required: true, min: 0 },
    extraEmails: { type: Number, required: true, min: 0 },
    extraStatus: {
      type: String,
      enum: EXTRA_STATUSES,
      default: 'none',
      required: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, default: '', trim: true, maxlength: 500 },
    source: {
      type: String,
      enum: REPORT_SOURCES,
      default: 'agent',
      required: true,
    },
    history: {
      type: [historyEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

dailyReportSchema.index({ agent: 1, workDate: 1 }, { unique: true });
dailyReportSchema.index({ workDate: 1 });
dailyReportSchema.index({ extraStatus: 1, workDate: -1 });

export const DailyReport = mongoose.model('DailyReport', dailyReportSchema);
