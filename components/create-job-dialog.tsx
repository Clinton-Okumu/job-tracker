"use client";

import { Loader2, Plus, X } from "lucide-react";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";
import { Label } from "./ui/label";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import React, { useState } from "react";
import { createJobApplication } from "@/lib/actions/job-applications";
import type { JobApplication } from "@/lib/models/models.types";
import { cn } from "@/lib/utils";
import { useToast } from "./ui/toast";

interface CreateJobApplicationDialogProps {
  boardId: string;
  columnId?: string;
  columns?: Array<{ _id: string; name: string }>;
  variant?: "column" | "header";
  onJobCreated?: (job: JobApplication) => void;
}

const INITIAL_FORM_DATA = {
  company: "",
  position: "",
  location: "",
  notes: "",
  salary: "",
  jobUrl: "",
  appliedDate: "",
  tags: "",
  description: "",
};

const REQUIRED_FIELD_MESSAGE = "This field needs to be filled.";

interface CreateFormErrors {
  column?: string;
  company?: string;
  position?: string;
}

export default function CreateJobApplicationDialog({
  boardId,
  columnId,
  columns,
  variant = "column",
  onJobCreated,
}: CreateJobApplicationDialogProps) {
  const [open, setOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [formData, setFormData] = useState(INITIAL_FORM_DATA);
  const [errors, setErrors] = useState<CreateFormErrors>({});
  const [selectedColumnId, setSelectedColumnId] = useState(
    columnId ?? columns?.[0]?._id ?? ""
  );
  const { toast } = useToast();

  const resolvedColumnId =
    columnId ??
    (columns?.some((column) => column._id === selectedColumnId)
      ? selectedColumnId
      : columns?.[0]?._id ?? "");

  const selectedColumnName =
    columns?.find((column) => column._id === resolvedColumnId)?.name;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const nextErrors: CreateFormErrors = {};
    if (!resolvedColumnId) nextErrors.column = REQUIRED_FIELD_MESSAGE;
    if (!formData.company.trim()) nextErrors.company = REQUIRED_FIELD_MESSAGE;
    if (!formData.position.trim()) nextErrors.position = REQUIRED_FIELD_MESSAGE;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const firstInvalidId = nextErrors.column
        ? "column-select"
        : nextErrors.company
          ? "company-create"
          : "position-create";
      document.getElementById(firstInvalidId)?.focus();
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      const result = await createJobApplication({
        ...formData,
        company: formData.company.trim(),
        position: formData.position.trim(),
        columnId: resolvedColumnId,
        boardId,
        tags: formData.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0),
      });

      if (!result.error) {
        if ("data" in result && result.data && onJobCreated) {
          onJobCreated(result.data as JobApplication);
        }
        toast(
          `Added ${formData.position || "application"}${
            selectedColumnName ? ` to ${selectedColumnName}` : ""
          }`,
          { variant: "success" }
        );
        setFormData(INITIAL_FORM_DATA);
        setSelectedColumnId(columnId ?? columns?.[0]?._id ?? "");
        setErrors({});
        setOpen(false);
      } else {
        toast(result.error, { variant: "error" });
      }
    } catch (err) {
      console.error(err);
      toast("Failed to add application", { variant: "error" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setErrors({});
      }}
    >
      <DialogTrigger asChild>
        {variant === "header" ? (
          <Button className="h-10 w-full gap-2 rounded-xl px-4 font-semibold shadow-md shadow-primary/20 sm:w-auto">
            <Plus className="h-4 w-4" />
            <span>Add Application</span>
          </Button>
        ) : (
          <Button
            variant="outline"
            className="w-full justify-center text-muted-foreground border-dashed border-2 hover:border-primary/50 hover:text-primary hover:bg-primary/5 rounded-xl h-9 transition-all gap-2 text-xs font-semibold shadow-2xs bg-white/70"
          >
            <Plus className="h-4 w-4" />
            <span>Add Application</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-[calc(100%-1.5rem)] rounded-2xl p-4 sm:max-w-xl sm:p-6">
        <DialogHeader className="space-y-1 pr-10">
          <DialogTitle className="text-xl font-bold text-foreground flex items-center gap-2">
            <span>New Job Application</span>
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-xs">
            Add a position you are targeting or tracking
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4 pt-2" onSubmit={handleSubmit} noValidate>
          {columns && columns.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="column-select" className="text-xs font-semibold">
                Column *
              </Label>
              <select
                id="column-select"
                name="columnId"
                value={resolvedColumnId}
                aria-invalid={Boolean(errors.column)}
                aria-describedby={errors.column ? "column-create-error" : undefined}
                onChange={(e) => {
                  setSelectedColumnId(e.target.value);
                  if (errors.column) {
                    setErrors({ ...errors, column: undefined });
                  }
                }}
                className={cn(
                  "flex h-11 w-full rounded-xl border border-input bg-background px-3 text-base shadow-xs outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:h-10 sm:text-sm",
                  errors.column && "border-destructive focus-visible:border-destructive"
                )}
              >
                {columns.map((column) => (
                  <option key={column._id} value={column._id}>
                    {column.name}
                  </option>
                ))}
              </select>
              {errors.column && (
                <p id="column-create-error" className="text-xs text-destructive">
                  {errors.column}
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="company-create" className="text-xs font-semibold">
                Company *
              </Label>
              <Input
                id="company-create"
                name="company"
                required
                aria-invalid={Boolean(errors.company)}
                aria-describedby={errors.company ? "company-create-error" : undefined}
                placeholder="e.g. Stripe, Google"
                value={formData.company}
                onChange={(e) => {
                  setFormData({ ...formData, company: e.target.value });
                  if (errors.company) {
                    setErrors({ ...errors, company: undefined });
                  }
                }}
                className="rounded-xl h-10"
              />
              {errors.company && (
                <p id="company-create-error" className="text-xs text-destructive">
                  {errors.company}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="position-create" className="text-xs font-semibold">
                Position *
              </Label>
              <Input
                id="position-create"
                name="position"
                required
                aria-invalid={Boolean(errors.position)}
                aria-describedby={errors.position ? "position-create-error" : undefined}
                placeholder="e.g. Frontend Engineer"
                value={formData.position}
                onChange={(e) => {
                  setFormData({ ...formData, position: e.target.value });
                  if (errors.position) {
                    setErrors({ ...errors, position: undefined });
                  }
                }}
                className="rounded-xl h-10"
              />
              {errors.position && (
                <p id="position-create-error" className="text-xs text-destructive">
                  {errors.position}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="location-create" className="text-xs font-semibold">
                Location{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </Label>
              <Input
                id="location-create"
                placeholder="e.g. Remote, San Francisco"
                value={formData.location}
                onChange={(e) =>
                  setFormData({ ...formData, location: e.target.value })
                }
                className="rounded-xl h-10"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="salary-create" className="text-xs font-semibold">
                Salary{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </Label>
              <Input
                id="salary-create"
                placeholder="e.g. Ksh 80k - Ksh 120k"
                value={formData.salary}
                onChange={(e) =>
                  setFormData({ ...formData, salary: e.target.value })
                }
                className="rounded-xl h-10"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="appliedDate-create" className="text-xs font-semibold">
                Applied Date{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </Label>
              <Input
                id="appliedDate-create"
                name="appliedDate"
                type="date"
                value={formData.appliedDate}
                onChange={(e) =>
                  setFormData({ ...formData, appliedDate: e.target.value })
                }
                className="rounded-xl h-11 sm:h-10"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="jobUrl-create" className="text-xs font-semibold">
                Job URL{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </Label>
              <Input
                id="jobUrl-create"
                name="jobUrl"
                type="url"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="https://..."
                value={formData.jobUrl}
                onChange={(e) =>
                  setFormData({ ...formData, jobUrl: e.target.value })
                }
                className="rounded-xl h-11 sm:h-10"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tags-create" className="text-xs font-semibold">
              Tags (comma-separated){" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </Label>
            <Input
              id="tags-create"
              placeholder="React, TypeScript, Remote"
              value={formData.tags}
              onChange={(e) =>
                setFormData({ ...formData, tags: e.target.value })
              }
              className="rounded-xl h-10"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description-create" className="text-xs font-semibold">
              Description{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </Label>
            <Textarea
              id="description-create"
              rows={2}
              placeholder="Brief description of the role..."
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              className="rounded-xl resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes-create" className="text-xs font-semibold">
              Notes{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </Label>
            <Textarea
              id="notes-create"
              rows={3}
              placeholder="Referrals, recruiter contacts, initial thoughts..."
              value={formData.notes}
              onChange={(e) =>
                setFormData({ ...formData, notes: e.target.value })
              }
              className="rounded-xl resize-none"
            />
          </div>

          <DialogFooter className="pt-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="rounded-xl"
            >
              <X className="h-4 w-4" />
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="rounded-xl shadow-md shadow-primary/20 gap-1.5"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" /> Add Application
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
