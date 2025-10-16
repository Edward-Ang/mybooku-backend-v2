import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';

export interface UploadResult {
  key: string;
  url: string;
  size: number;
}

@Injectable()
export class R2UploadService {
  private readonly logger = new Logger(R2UploadService.name);
  private readonly s3Client: S3Client;
  private readonly bucketName: string;
  private readonly publicUrl: string;

  constructor(private configService: ConfigService) {
    const accountId = this.configService.get<string>('R2_ACCOUNT_ID');
    const accessKeyId = this.configService.get<string>('R2_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>('R2_SECRET_ACCESS_KEY');
    this.bucketName = this.configService.get<string>('R2_BUCKET_NAME')!;
    this.publicUrl = this.configService.get<string>('R2_PUBLIC_DOMAIN')!;

    if (!accountId || !accessKeyId || !secretAccessKey || !this.bucketName) {
      throw new Error('R2 configuration is incomplete');
    }

    this.s3Client = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }

  async uploadBusinessPhoto(
    userId: string,
    businessId: string,
    file: Buffer,
    originalFilename: string,
    mimeType: string,
  ): Promise<UploadResult> {
    try {
      const fileExtension = this.getFileExtension(originalFilename);
      const uniqueFilename = `${uuidv4()}${fileExtension}`;
      const key = `user/${userId}/business/${businessId}/gallery/${uniqueFilename}`;

      const command = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        Body: file,
        ContentType: mimeType,
        CacheControl: 'public, max-age=31536000', // 1 year cache
      });

      await this.s3Client.send(command);

      const url = `${this.publicUrl}/${key}`;

      this.logger.log(`Successfully uploaded business photo: ${key}`);

      return {
        key,
        url,
        size: file.length,
      };
    } catch (error) {
      this.logger.error(`Failed to upload business photo: ${error.message}`, error.stack);
      throw new Error(`Failed to upload photo: ${error.message}`);
    }
  }

  async deleteBusinessPhoto(key: string): Promise<void> {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      await this.s3Client.send(command);
      this.logger.log(`Successfully deleted business photo: ${key}`);
    } catch (error) {
      this.logger.error(`Failed to delete business photo: ${error.message}`, error.stack);
      throw new Error(`Failed to delete photo: ${error.message}`);
    }
  }

  private getFileExtension(filename: string): string {
    const lastDotIndex = filename.lastIndexOf('.');
    return lastDotIndex !== -1 ? filename.substring(lastDotIndex) : '';
  }

  extractKeyFromUrl(url: string): string | null {
    try {
      const urlObj = new URL(url);
      // Remove leading slash
      return urlObj.pathname.substring(1);
    } catch {
      return null;
    }
  }
}