export const MAX_COACH_PLANS = 5;
export const PLAN_FIELD_LIMIT = 160;

export interface IfThenPlan {
  situation: string;
  action: string;
}

export interface CoachPlan extends IfThenPlan {
  id: string;
  active: boolean;
  reminder_selected: boolean;
}

export const PLAN_SUGGESTIONS: readonly IfThenPlan[] = [
  { situation: 'jag blir sugen på kvällen', action: 'tar jag te och en frukt' },
  { situation: 'ett möte drar över', action: 'tar jag min paus efteråt och äter mitt mellanmål om jag är hungrig' },
  { situation: 'en promenad känns för lång', action: 'väljer jag en kortare sväng eller rörelse sittande' },
  { situation: 'jag vill varva ner på kvällen', action: 'läser jag några sidor eller lyssnar på lugn musik' },
];

export function ifThenReminderText(plan: IfThenPlan) {
  const { situation, action } = plan;
  return `Om ${situation.trim()}, så ${action.trim()}`;
}
