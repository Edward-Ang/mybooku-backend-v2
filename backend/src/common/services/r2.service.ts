import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  DeleteObjectCommand,
  PutObjectCommandInput,
  GetObjectCommandOutput,
  ListObjectsV2CommandOutput,
  DeleteObjectCommandOutput,
} from '@aws-sdk/client-s3';
import { Readable } from 'stream';

@Injectable()
export class R2Service {
  private readonly s3Client: S3Client;
  private readonly bucketName: string;
  private readonly publicDomain: string;
  private readonly logger = new Logger(R2Service.name);

  constructor(private readonly configService: ConfigService) {
    // Trim whitespace from all env variables
    const accountId = this.configService.get<string>('R2_ACCOUNT_ID', '').trim();
    const accessKeyId = this.configService.get<string>('R2_ACCESS_KEY_ID', '').trim();
    const secretAccessKey = this.configService.get<string>(
      'R2_SECRET_ACCESS_KEY',
      '',
    ).trim();
    this.bucketName = this.configService.get<string>('R2_BUCKET_NAME', '').trim();
    this.publicDomain = this.configService.get<string>(
      'R2_PUBLIC_DOMAIN',
      '',
    ).trim();

    // Log configuration for debugging (mask sensitive data)
    this.logger.log(`R2 Configuration:`);
    this.logger.log(`  Account ID: ${accountId ? `${accountId.substring(0, 8)}...` : 'NOT SET'}`);
    this.logger.log(`  Access Key ID: ${accessKeyId ? `${accessKeyId.substring(0, 8)}...` : 'NOT SET'}`);
    this.logger.log(`  Bucket Name: ${this.bucketName || 'NOT SET'}`);
    this.logger.log(`  Public Domain: ${this.publicDomain || 'NOT SET'}`);

    if (!accountId || !accessKeyId || !secretAccessKey || !this.bucketName) {
      this.logger.warn(
        'R2 configuration is incomplete. R2Service will not function properly.',
      );
    }

    const endpoint = `https://${accountId}.r2.cloudflarestorage.com`;
    this.logger.log(`  Endpoint: ${endpoint}`);

    this.s3Client = new S3Client({
      region: 'auto',
      endpoint: endpoint,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }

  /**
   * Upload an object to the R2 bucket
   * @param key - The key/path for the object in the bucket
   * @param body - The content to upload (Buffer or string)
   * @param contentType - The MIME type of the content
   * @returns The result of the upload operation
   */
  async uploadObject(
    key: string,
    body: Buffer | string,
    contentType: string,
  ): Promise<void> {
    try {
      const input: PutObjectCommandInput = {
        Bucket: this.bucketName,
        Key: key,
        Body: body,
        ContentType: contentType,
      };

      const command = new PutObjectCommand(input);
      await this.s3Client.send(command);

      this.logger.log(`Successfully uploaded object: ${key}`);
    } catch (error) {
      this.logger.error(`Failed to upload object: ${key}`, error.stack);
      throw error;
    }
  }

  /**
   * Get an object from the R2 bucket
   * @param key - The key/path of the object to retrieve
   * @returns The object data as a Buffer
   */
  async getObject(key: string): Promise<Buffer> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      const response: GetObjectCommandOutput =
        await this.s3Client.send(command);

      // Convert the readable stream to a buffer
      const stream = response.Body as Readable;
      const chunks: Buffer[] = [];

      return new Promise((resolve, reject) => {
        stream.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        stream.on('error', reject);
        stream.on('end', () => resolve(Buffer.concat(chunks)));
      });
    } catch (error) {
      this.logger.error(`Failed to get object: ${key}`, error.stack);
      throw error;
    }
  }

  /**
   * Get an object stream from the R2 bucket (useful for large files)
   * @param key - The key/path of the object to retrieve
   * @returns The object data as a Readable stream
   */
  async getObjectStream(key: string): Promise<Readable> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      const response: GetObjectCommandOutput =
        await this.s3Client.send(command);

      return response.Body as Readable;
    } catch (error) {
      this.logger.error(`Failed to get object stream: ${key}`, error.stack);
      throw error;
    }
  }

  /**
   * List objects in the R2 bucket with optional prefix filter
   * @param prefix - Optional prefix to filter objects
   * @returns Array of object keys
   */
  async listObjects(prefix?: string): Promise<string[]> {
    try {
      const command = new ListObjectsV2Command({
        Bucket: this.bucketName,
        Prefix: prefix,
      });

      const response: ListObjectsV2CommandOutput =
        await this.s3Client.send(command);

      const keys = response.Contents?.map((object) => object.Key) || [];

      this.logger.log(
        `Listed ${keys.length} objects${prefix ? ` with prefix: ${prefix}` : ''}`,
      );

      return keys.filter((key): key is string => key !== undefined);
    } catch (error) {
      this.logger.error(
        `Failed to list objects${prefix ? ` with prefix: ${prefix}` : ''}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Delete an object from the R2 bucket
   * @param key - The key/path of the object to delete
   * @returns The result of the delete operation
   */
  async deleteObject(key: string): Promise<void> {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      const response: DeleteObjectCommandOutput =
        await this.s3Client.send(command);

      this.logger.log(`Successfully deleted object: ${key}`);
    } catch (error) {
      this.logger.error(`Failed to delete object: ${key}`, error.stack);
      throw error;
    }
  }

  /**
   * Get the public URL for an object in the R2 bucket
   * @param key - The key/path of the object
   * @returns The public URL of the object
   */
  getPublicUrl(key: string): string {
    if (!this.publicDomain) {
      this.logger.warn(
        'R2_PUBLIC_DOMAIN is not configured. Returning key as URL.',
      );
      return key;
    }

    // Remove leading slash if present
    const cleanKey = key.startsWith('/') ? key.slice(1) : key;

    // Construct the public URL using the configured domain
    return `${this.publicDomain}/${cleanKey}`;
  }
}
