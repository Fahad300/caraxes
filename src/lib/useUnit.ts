import { useProfile } from './profile';
import { asUnit, type Unit } from './units';

export const useUnit = (): Unit => asUnit(useProfile().data?.weight_unit);
