import { typeid } from 'typeid-js';
import {
  Entity,
  PrimaryColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  BeforeInsert,
} from 'typeorm';
import { Business } from './business.entity';
import { TYPEID_PREFIX } from '../../common/constants/typeid-prefix.constant';

@Entity('business_photos')
@Index(['businessId', 'isPrimary'])
@Index(['businessId', 'displayOrder'])
export class BusinessPhoto {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'business_id' })
  businessId: string;

  @ManyToOne(() => Business, (business) => business.photos, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'business_id' })
  business: Business;

  @Column({ name: 'source_url' })
  sourceUrl: string;

  @Column({ name: 'alt_text', nullable: true })
  altText?: string;

  @Column({ name: 'is_primary', default: false })
  isPrimary: boolean;

  @Column({ name: 'display_order', default: 0 })
  displayOrder: number;

  @Column({ name: 'file_size', nullable: true })
  fileSize?: number;

  @Column({ name: 'file_type', length: 50, nullable: true })
  fileType?: string;

  @Column({ name: 'original_filename', nullable: true })
  originalFilename?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @BeforeInsert()
  generateId() {
    this.id = typeid(TYPEID_PREFIX.BUSINESS_PHOTO).toUUID();
  }
}