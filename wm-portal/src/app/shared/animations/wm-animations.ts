import {
  animate,
  query,
  stagger,
  state,
  style,
  transition,
  trigger,
} from '@angular/animations';

export const wmPanelSlideRight = trigger('wmPanelSlideRight', [
  state(
    'void',
    style({
      transform: 'translateX(100%)',
      opacity: 0,
    }),
  ),
  state('*', style({ transform: 'translateX(0)', opacity: 1 })),
  transition('void => *', animate('300ms ease-out')),
  transition('* => void', animate('200ms ease-in')),
]);

export const wmSidebarSlideLeft = trigger('wmSidebarSlideLeft', [
  state(
    'void',
    style({
      transform: 'translateX(-12px)',
      opacity: 0,
    }),
  ),
  state('*', style({ transform: 'translateX(0)', opacity: 1 })),
  transition('void => *', animate('280ms ease-out')),
]);

export const wmInsightList = trigger('wmInsightList', [
  transition(':enter', [
    query(
      ':enter',
      [
        style({ opacity: 0, transform: 'translateY(6px)' }),
        stagger(50, [
          animate(
            '220ms ease-out',
            style({ opacity: 1, transform: 'translateY(0)' }),
          ),
        ]),
      ],
      { optional: true },
    ),
  ]),
]);

export const wmLiveRowEnter = trigger('wmLiveRowEnter', [
  transition(':enter', [
    style({ opacity: 0, transform: 'translateY(-6px)' }),
    animate('200ms ease-out', style({ opacity: 1, transform: 'translateY(0)' })),
  ]),
]);
