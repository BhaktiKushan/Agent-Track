import mongoose from 'mongoose';
import {
  MAKEUP_STATUSES,
  MAX_REPORT_COUNT,
  MIN_REPORT_COUNT,
} from '../config/constants.js';

const optionalCountField = {
  type: Number,
  default: 0,
  min: MIN_REPORT_COUNT,
  max: MAX_REPORT_COUNT,
  validate: {
    validator: Number.isInteger,
    message: 'Email counts must be whole numbers',
  },
};

const makeupRequestSchema = new mongoose.Schema(
  {
    agent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    requestedEmails: {
      type: Number,
      required: true,
      min: 1,
      max: MAX_REPORT_COUNT,
      validate: {
        validator: Number.isInteger,
        message: 'Requested emails must be a whole number',
      },
    },
    dueDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    note: { type: String, default: '', trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: MAKEUP_STATUSES,
      default: 'requested',
      required: true,
    },
    workDate: {
      type: String,
      match: /^\d{4}-\d{2}-\d{2}$/,
      default: null,
    },
    closedNotSent: optionalCountField,
    drafted: optionalCountField,
    approved: optionalCountField,
    sent: optionalCountField,
    approvedNotSent: optionalCountField,
    notApproved: optionalCountField,
    submittedAt: { type: Date, default: null },
    creditedEmails: { type: Number, default: 0, min: 0 },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, default: '', trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

makeupRequestSchema.index({ agent: 1, status: 1 });
makeupRequestSchema.index({ status: 1, createdAt: -1 });
makeupRequestSchema.index({ workDate: 1 });

export const MakeupRequest = mongoose.model(
  'MakeupRequest',
  makeupRequestSchema
);
