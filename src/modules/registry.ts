import type { AppModule } from '../core/module'
import { bodyModule } from './body'
import { dietModule } from './diet'
import { rewardsModule } from './rewards'
import { trainingModule } from './training'

/**
 * Every feature lives in a module. To add one (sleep, sport, supplements…):
 * create src/modules/<name>/ with its events, screens and RewardSource,
 * then add it here. Order sets the bottom navigation and Today cards.
 */
export const MODULES: AppModule[] = [trainingModule, dietModule, bodyModule, rewardsModule]
