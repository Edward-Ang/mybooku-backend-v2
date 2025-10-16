import { SetMetadata } from '@nestjs/common';
import { FeatureType } from '../enum';

export const REQUIRES_FEATURE_KEY = 'requiresFeature';
export const RequiresFeature = (feature: FeatureType) =>
  SetMetadata(REQUIRES_FEATURE_KEY, feature);
