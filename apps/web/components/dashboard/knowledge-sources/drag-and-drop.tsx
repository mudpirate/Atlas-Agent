"use client";
import { useCreateFileResource } from "@/hooks/useResource";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { ReloadIcon } from "@workspace/ui/components/icons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { CirclePlus, Loader2, SquareCheckBig } from "lucide-react";
import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { ResourceCategory } from "@/lib/api/resource";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

const CATEGORY_LABELS: Record<ResourceCategory, string> = {
  GENERAL: "General",
  BILLING: "Billing",
  DOCS: "Technical / Docs",
  SALES: "Sales",
};

export const DragAndDrop = () => {
  const [showSuccess, setShowSuccess] = useState(false);
  const [category, setCategory] = useState<ResourceCategory>("GENERAL");
  const { workspace } = useWorkspaceStore();
  const createResourceMutation = useCreateFileResource();
  const [fileName, setFileName] = useState<string | null>(null);
  const isUploading = createResourceMutation.isPending;

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (isUploading) return;
      if (!workspace?.id) return;
      if (acceptedFiles.length === 0) return;

      const [file] = acceptedFiles;
      if (!file) return;

      setFileName(file.name);
      setShowSuccess(false);

      createResourceMutation.mutate(
        { file, workspaceId: workspace.id, category },
        {
          onSuccess: () => {
            setShowSuccess(true);
          },
        },
      );
    },
    [createResourceMutation, workspace, isUploading, category],
  );

  const { getRootProps, getInputProps, isDragReject, isDragActive } =
    useDropzone({
      onDrop,
      multiple: false,
      maxSize: MAX_FILE_SIZE,
      disabled: isUploading,
      accept: {
        "application/pdf": [".pdf"],
        "text/csv": [".csv"],
        "text/plain": [".txt"],
      },
    });

  const handleUploadAnother = () => {
    setShowSuccess(false);
    createResourceMutation.reset();
  };

  return (
    <div
      className={`flex-1 h-full p-0.5 flex flex-col gap-2 ${isDragActive && "bg-emerald-100"} ${isDragReject && "bg-red-100"} rounded-lg`}
    >
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-neutral-500 tracking-tight whitespace-nowrap">
          Agent category
        </span>
        <Select
          value={category}
          onValueChange={(v) => setCategory(v as ResourceCategory)}
          disabled={isUploading}
        >
          <SelectTrigger className="h-7 text-xs w-44 border-neutral-300 bg-white/70">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.entries(CATEGORY_LABELS) as [ResourceCategory, string][]).map(
              ([value, label]) => (
                <SelectItem key={value} value={value} className="text-xs">
                  {label}
                </SelectItem>
              ),
            )}
          </SelectContent>
        </Select>
      </div>

      {showSuccess && !isUploading ? (
        <div className="border flex-1 rounded-lg flex flex-col items-center justify-center gap-2">
          <span className="flex gap-1 items-center text-sm font-semibold text-emerald-800">
            <SquareCheckBig size={16} />
            Document imported successfully
          </span>
          <span className="text-xs text-neutral-500 tracking-tight">
            The content of your document is now ready to use by Cenra AI. Review
            it below.
          </span>
          <button
            type="button"
            onClick={handleUploadAnother}
            className="mt-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-neutral-500 border border-dashed border-neutral-300 hover:border-neutral-400 bg-white/70 hover:bg-white/80 transition-all duration-200 flex items-center gap-2 tracking-tight"
          >
            Import another file
            <ReloadIcon size="10px" />
          </button>
        </div>
      ) : (
        <div
          {...getRootProps()}
          className={`w-full flex-1 border-2 border-dashed p-6 rounded-lg transition-all duration-300 flex flex-col justify-center items-center ${
            isUploading
              ? "bg-white/70 border-neutral-300 cursor-not-allowed"
              : isDragReject
                ? "border-red-500 bg-white/70 cursor-pointer"
                : isDragActive
                  ? "border-emerald-500 bg-white/70 hover:bg-white/80 cursor-pointer"
                  : "border-neutral-300 bg-white/70 hover:bg-white/80 cursor-pointer"
          }`}
        >
          <input {...getInputProps()} />
          {isUploading ? (
            <div className="flex flex-col items-center justify-center gap-1 text-center">
              <Loader2
                size={20}
                strokeWidth={1}
                className="animate-spin text-neutral-500 mb-1"
              />
              <span className="font-semibold text-sm text-neutral-700 max-w-2xl truncate">
                {fileName}
              </span>
              <span className="text-xs text-neutral-500 tracking-tight animate-pulse">
                Uploading your document...
              </span>
            </div>
          ) : (
            <>
              <CirclePlus
                size={20}
                strokeWidth={2.5}
                className={`${isDragReject ? "text-red-600" : "text-neutral-500"} mb-1.5`}
              />
              <span
                className={`font-medium text-sm ${isDragReject ? "text-red-600" : "text-neutral-500"} tracking-tight mb-0.5`}
              >
                {isDragReject
                  ? "File is invalid"
                  : "Drag and drop document file here"}
              </span>
              <span className="text-xs text-neutral-400 tracking-tighter">
                Accepted file types: .pdf, .csv, .txt &bull; Max 5MB
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
};
