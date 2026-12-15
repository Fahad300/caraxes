export interface MealPayload {
  name: string
  kcal: number
  protein: number
}

declare module '../../core/events' {
  interface EventMap {
    'diet.meal': MealPayload
  }
}

export {}
