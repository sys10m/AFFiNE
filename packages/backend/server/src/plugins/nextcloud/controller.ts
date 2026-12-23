import type { RawBodyRequest } from '@nestjs/common';
import { Controller, Get, Param, Post, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';

import { GraphqlBadRequest } from '../../base';
import { CurrentUser } from '../../core/auth';
import { NextcloudService } from './service';

const readRequestBody = async (req: RawBodyRequest<Request>) => {
  if (req.rawBody?.length) {
    return req.rawBody;
  }
  if (Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return Buffer.from(req.body);
  }
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    const maybeFile = (req.body as { contentBase64?: string }).contentBase64;
    if (maybeFile) {
      return Buffer.from(maybeFile, 'base64');
    }
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
};

@Controller('/api/nextcloud')
export class NextcloudController {
  constructor(private readonly nextcloud: NextcloudService) {}

  @Post('/accounts/:accountId/upload')
  async upload(
    @CurrentUser() user: CurrentUser,
    @Param('accountId') accountId: string,
    @Query('path') path: string | undefined,
    @Query('filename') filenameQuery: string | undefined,
    @Req() req: RawBodyRequest<Request>
  ) {
    const body = await readRequestBody(req);
    const filename =
      filenameQuery ||
      (typeof req.body === 'object' &&
      req.body &&
      'filename' in req.body &&
      typeof (req.body as { filename?: unknown }).filename === 'string'
        ? (req.body as { filename: string }).filename
        : undefined);
    if (!filename) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_filename_required',
        message: 'A filename is required to upload to Nextcloud.',
      });
    }
    if (!body.length) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_empty_upload',
        message: 'Cannot upload an empty file to Nextcloud.',
      });
    }
    return await this.nextcloud.upload({
      userId: user.id,
      accountId,
      filename,
      mime: req.headers['content-type'] ?? null,
      path:
        path ||
        (typeof req.body === 'object' &&
        req.body &&
        'path' in req.body &&
        typeof (req.body as { path?: unknown }).path === 'string'
          ? (req.body as { path: string }).path
          : undefined),
      body,
    });
  }

  @Get('/accounts/:accountId/files')
  async listFiles(
    @CurrentUser() user: CurrentUser,
    @Param('accountId') accountId: string,
    @Query('path') path?: string,
    @Query('q') query?: string
  ) {
    return await this.nextcloud.browse({
      userId: user.id,
      accountId,
      path,
      query,
    });
  }

  @Get('/accounts/:accountId/files/:fileId/meta')
  async meta(
    @CurrentUser() user: CurrentUser,
    @Param('accountId') accountId: string,
    @Param('fileId') fileId: string
  ) {
    return await this.nextcloud.getMeta(user.id, accountId, fileId);
  }

  @Get('/accounts/:accountId/files/:fileId/content')
  async content(
    @CurrentUser() user: CurrentUser,
    @Param('accountId') accountId: string,
    @Param('fileId') fileId: string,
    @Res() res: Response
  ) {
    const { meta, response } = await this.nextcloud.download(
      user.id,
      accountId,
      fileId
    );
    const buffer = Buffer.from(await response.arrayBuffer());
    res.setHeader(
      'Content-Type',
      meta.mime ||
        response.headers.get('content-type') ||
        'application/octet-stream'
    );
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(meta.name)}`
    );
    res.setHeader('Content-Length', String(buffer.length));
    res.end(buffer);
  }

  @Get('/accounts/:accountId/files/:fileId/preview')
  async preview(
    @CurrentUser() user: CurrentUser,
    @Param('accountId') accountId: string,
    @Param('fileId') fileId: string,
    @Res() res: Response
  ) {
    const response = await this.nextcloud.preview(user.id, accountId, fileId);
    const buffer = Buffer.from(await response.arrayBuffer());
    res.setHeader(
      'Content-Type',
      response.headers.get('content-type') || 'image/png'
    );
    res.setHeader('Content-Length', String(buffer.length));
    res.end(buffer);
  }
}
