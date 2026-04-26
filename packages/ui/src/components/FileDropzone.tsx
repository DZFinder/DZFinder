"use client";

import * as React from "react";
import { useDropzone } from "react-dropzone";
import { Upload, FileText, Image, Music } from "lucide-react";
import { cn } from "../lib/utils";

interface FileDropzoneProps {
  onFiles: (files: File[]) => void;
  accept?: Record<string, string[]>;
  maxFiles?: number;
  className?: string;
  disabled?: boolean;
}

const DEFAULT_ACCEPT = {
  "application/pdf": [".pdf"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
  "text/plain": [".txt", ".md"],
  "text/csv": [".csv"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "audio/wav": [".wav"],
  "audio/mpeg": [".mp3"],
  "audio/webm": [".webm"],
};

export function FileDropzone({
  onFiles,
  accept = DEFAULT_ACCEPT,
  maxFiles = 5,
  className,
  disabled,
}: FileDropzoneProps) {
  const { getRootProps, getInputProps, isDragActive, acceptedFiles } = useDropzone({
    onDrop: onFiles,
    accept,
    maxFiles,
    disabled,
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 transition-colors cursor-pointer",
        isDragActive
          ? "border-primary bg-primary/5"
          : "border-border hover:border-primary/50 hover:bg-muted/50",
        disabled && "opacity-50 cursor-not-allowed",
        className,
      )}
    >
      <input {...getInputProps()} />
      <div className="flex gap-3 text-muted-foreground mb-3">
        <FileText className="h-6 w-6" />
        <Image className="h-6 w-6" />
        <Music className="h-6 w-6" />
      </div>
      <p className="text-sm text-muted-foreground text-center">
        {isDragActive ? "Drop files here…" : "Drag & drop or click to attach"}
      </p>
      <p className="text-xs text-muted-foreground mt-1">
        PDF, DOCX, XLSX, TXT, images, audio
      </p>
      {acceptedFiles.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {acceptedFiles.map((file) => (
            <span
              key={file.name}
              className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs text-primary"
            >
              {file.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
