import { typeid } from 'typeid-js';
import {
  Entity,
  Column,
  PrimaryColumn,
  BeforeInsert,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { LimitType } from '../enum';
import { SubscriptionPlan } from './subscription-plan.entity';
import { TYPEID_PREFIX } from '../../common/constants/typeid-prefix.constant';

@Entity('plan_limits')
export class PlanLimit {
  @PrimaryColumn('uuid')
  id: string;

  @ManyToOne(() => SubscriptionPlan, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'plan_id' })
  plan: SubscriptionPlan;

  @Column({ name: 'plan_id', type: 'uuid' })
  planId: string;

  @Column({ name: 'limit_type', type: 'enum', enum: LimitType })
  limitType: LimitType;

  @Column({
    name: 'limit_value',
    type: 'int',
    nullable: true,
    comment: 'null means unlimited',
  })
  limitValue?: number | null;

  @BeforeInsert()
  generateId() {
    const tid = typeid(TYPEID_PREFIX.PLAN_LIMIT || 'plimit');
    this.id = tid.toUUID();
  }
}
