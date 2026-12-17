---
title: File Upload & Streaming
scope: core
category: core
detect: []
---

# File Upload & Streaming

Uploads are a top attack vector. Missing size limits exhaust memory and disk, unchecked content types let attackers store executable or malicious files, and client filenames enable path traversal.

## Rules

- **MUST** `file-upload/size-limit` — Enforce a maximum file size at the parser level (Multer `limits` / `@fastify/multipart` `limits`), and per route where it differs.
- **MUST** `file-upload/validate-type` — Validate file type against an allowlist. The client-supplied MIME type and extension are attacker-controlled, so check the content (magic bytes) where it matters (anything served back to users or processed further).
- **MUST** `file-upload/no-client-filenames` — Never use the client's filename in a storage path. Generate a name (UUID plus a validated extension) and keep the original only as escaped metadata.
- **SHOULD** `file-upload/stream-large` — Stream large uploads to storage (disk or object storage) instead of buffering whole files in memory.
- **SHOULD** `file-upload/streamable-file` — Return downloads as `StreamableFile`, which works on both Express and Fastify and keeps interceptors working.
- **SHOULD** `file-upload/content-disposition` — Set `Content-Disposition: attachment` and an explicit content type on downloads of user-uploaded content.
- **CONSIDER** `file-upload/malware-scan` — Malware scanning or a quarantine bucket. Trigger: files are shared with other users or opened by staff.

## When to Deviate

- Direct-to-storage uploads (pre-signed S3/GCS URLs) bypass the app entirely. Validate size and type in the signing policy and again when processing.
- Platform specifics: Express uses Multer with `FileInterceptor`. Fastify needs `@fastify/multipart`. See the platform stack files.

## Example

```typescript
@Post('avatar')
@UseInterceptors(FileInterceptor('file')) // Express/Multer; see stacks/platform/fastify.md for Fastify
async uploadAvatar(
  @UploadedFile(
    new ParseFilePipe({
      validators: [
        new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }),
        new FileTypeValidator({ fileType: /^image\/(jpeg|png|webp)$/ }),
      ],
    }),
  )
  file: UploadedFileData,
): Promise<UploadResponseDto> {
  return this.uploads.saveAvatar(file); // service generates the storage key
}

@Get('reports/:id')
async download(@Param('id', ParseUUIDPipe) id: string): Promise<StreamableFile> {
  const stream = await this.reports.openStream(id);
  return new StreamableFile(stream, {
    type: 'application/pdf',
    disposition: `attachment; filename="report-${id}.pdf"`,
  });
}
```

## See Also

- `stacks/platform/express.md`: Multer configuration.
- `stacks/platform/fastify.md`: `@fastify/multipart`.
