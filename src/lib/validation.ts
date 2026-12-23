import { z } from "zod";
import { DATE_REGEX, isValidDateString } from "@/lib/dates";

export const MAX_SLOTS_PER_LOBBY = 20;
export const DEFAULT_SLOTS_PREFILL = 18;

const wholePositiveNumber = (label: string, max?: number) => {
  let schema = z
    .number({ invalid_type_error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(1, `${label} must be at least 1.`);
  if (max !== undefined) {
    schema = schema.max(max, `${label} cannot be more than ${max}.`);
  }
  return schema;
};

const wholeNonNegativeNumber = (label: string) =>
  z
    .number({ invalid_type_error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(0, `${label} cannot be negative.`);

export const dateSchema = z
  .string()
  .regex(DATE_REGEX, "Date must be in YYYY-MM-DD format.")
  .refine(isValidDateString, "Please choose a valid calendar date.");

export const slotGroupSchema = z.object({
  price: wholePositiveNumber("Price per slot"),
  slots: wholePositiveNumber("Slots", MAX_SLOTS_PER_LOBBY),
});

export const entryPayloadSchema = z
  .object({
    date: dateSchema,
    lobbyId: z.string().min(1, "Please select a lobby."),
    status: z.enum(["RAN", "CANCELLED"]),
    mode: z.enum(["SOLO", "COLAB"]),
    composition: z.enum(["SAME", "MIXED"]),
    slotGroups: z.array(slotGroupSchema),
  })
  .superRefine((data, ctx) => {
    if (data.status === "CANCELLED") {
      if (data.slotGroups.length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Cancelled lobbies must not contain any slots.",
          path: ["slotGroups"],
        });
      }
      return;
    }

    if (data.slotGroups.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter at least one price and slot row.",
        path: ["slotGroups"],
      });
      return;
    }

    if (data.composition === "SAME" && data.slotGroups.length !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Same composition must have exactly one slot group.",
        path: ["slotGroups"],
      });
    }

    const totalSlots = data.slotGroups.reduce((sum, g) => sum + g.slots, 0);
    if (totalSlots > MAX_SLOTS_PER_LOBBY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Total slots cannot exceed ${MAX_SLOTS_PER_LOBBY} (got ${totalSlots}).`,
        path: ["slotGroups"],
      });
    }
    if (totalSlots < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Total slots must be at least 1.",
        path: ["slotGroups"],
      });
    }
  });

export const adminEditEntrySchema = z
  .object({
    status: z.enum(["RAN", "CANCELLED"]),
    mode: z.enum(["SOLO", "COLAB"]),
    composition: z.enum(["SAME", "MIXED"]),
    slotGroups: z.array(slotGroupSchema),
    adminNote: z.string().trim().max(500).optional(),
    resolveRemarkId: z.string().min(1).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === "CANCELLED") {
      if (data.slotGroups.length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Cancelled lobbies must not contain any slots.",
          path: ["slotGroups"],
        });
      }
      return;
    }

    if (data.slotGroups.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter at least one price and slot row.",
        path: ["slotGroups"],
      });
      return;
    }

    if (data.composition === "SAME" && data.slotGroups.length !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Same composition must have exactly one slot group.",
        path: ["slotGroups"],
      });
    }

    const totalSlots = data.slotGroups.reduce((sum, g) => sum + g.slots, 0);
    if (totalSlots > MAX_SLOTS_PER_LOBBY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Total slots cannot exceed ${MAX_SLOTS_PER_LOBBY} (got ${totalSlots}).`,
        path: ["slotGroups"],
      });
    }
  });

export const remarkCreateSchema = z.object({
  entryId: z.string().min(1, "Entry ID is required."),
  message: z
    .string()
    .trim()
    .min(3, "Please describe the change you need (at least 3 characters).")
    .max(500, "Remark message must be 500 characters or fewer."),
});

export const remarkResolveSchema = z.object({
  status: z.enum(["DONE", "REJECTED"]),
  adminNote: z.string().trim().max(500).optional(),
});

export const lobbyTypeUpdateSchema = z.object({
  defaultPrice: wholePositiveNumber("Default price"),
  ppCost: wholeNonNegativeNumber("PP cost"),
  maintenanceCost: wholeNonNegativeNumber("Maintenance cost"),
});

export const passwordResetSchema = z.object({
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password is too long."),
});

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required.").max(64),
  password: z.string().min(1, "Password is required.").max(128),
});

export type EntryPayload = z.infer<typeof entryPayloadSchema>;
export type AdminEditEntryPayload = z.infer<typeof adminEditEntrySchema>;
