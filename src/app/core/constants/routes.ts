export enum RoutePath {
    DRILLS = 'drills',
    TRAININGS = 'trainings',
    PLAYS = 'plays',
    PLAYBOOKS = 'playbooks',
    ADMIN = 'admin',
    LOGIN = 'login',
    NEW = 'new',
    EDIT = 'edit',
    COPY = 'copy',
    ID_PARAM = ':id'
}

export const APP_ROUTES = {
    HOME: '/',
    DRILLS: `/${RoutePath.DRILLS}`,
    DRILL_DETAIL: (id: string) => `/${RoutePath.DRILLS}/${id}`,
    TRAININGS: `/${RoutePath.TRAININGS}`,
    TRAINING_NEW: `/${RoutePath.TRAININGS}/${RoutePath.NEW}`,
    TRAINING_DETAIL: (id: string) => `/${RoutePath.TRAININGS}/${id}`,
    TRAINING_EDIT: (id: string) => `/${RoutePath.TRAININGS}/${id}/${RoutePath.EDIT}`,
    TRAINING_COPY: (id: string) => `/${RoutePath.TRAININGS}/${id}/${RoutePath.COPY}`,
    PLAYS: `/${RoutePath.PLAYS}`,
    PLAY_DETAIL: (id: string) => `/${RoutePath.PLAYS}/${id}`,
    PLAYBOOKS: `/${RoutePath.PLAYBOOKS}`,
    PLAYBOOK_NEW: `/${RoutePath.PLAYBOOKS}/${RoutePath.NEW}`,
    PLAYBOOK_DETAIL: (id: string) => `/${RoutePath.PLAYBOOKS}/${id}`,
    PLAYBOOK_EDIT: (id: string) => `/${RoutePath.PLAYBOOKS}/${id}/${RoutePath.EDIT}`,
    PLAYBOOK_COPY: (id: string) => `/${RoutePath.PLAYBOOKS}/${id}/${RoutePath.COPY}`,

    LOGIN: `/${RoutePath.LOGIN}`,

    ADMIN: {
        ROOT: `/${RoutePath.ADMIN}`,
        LOGIN: `/${RoutePath.ADMIN}/${RoutePath.LOGIN}`,
        PREVIEW: `/${RoutePath.ADMIN}/preview`,
        DASHBOARD: `/${RoutePath.ADMIN}`,
        DRILLS: `/${RoutePath.ADMIN}/${RoutePath.DRILLS}`,
        DRILL_NEW: `/${RoutePath.ADMIN}/${RoutePath.DRILLS}/${RoutePath.NEW}`,
        DRILL_EDIT: (id: string) => `/${RoutePath.ADMIN}/${RoutePath.DRILLS}/${RoutePath.EDIT}/${id}`,
        PLAYS_LIST: `/${RoutePath.ADMIN}/plays`,
        PLAYS_NEW: `/${RoutePath.ADMIN}/plays/${RoutePath.NEW}`,
        PLAYS_EDIT: (id: string) => `/${RoutePath.ADMIN}/plays/${RoutePath.EDIT}/${id}`,
    }
} as const;

// Patterns for route definitions (app.routes.ts, admin.routes.ts)
export const ROUTE_PATTERNS = {
    DRILLS: RoutePath.DRILLS,
    DRILL_DETAIL: `${RoutePath.DRILLS}/${RoutePath.ID_PARAM}`,
    TRAININGS: RoutePath.TRAININGS,
    TRAINING_NEW: `${RoutePath.TRAININGS}/${RoutePath.NEW}`,
    TRAINING_DETAIL: `${RoutePath.TRAININGS}/${RoutePath.ID_PARAM}`,
    TRAINING_EDIT: `${RoutePath.TRAININGS}/${RoutePath.ID_PARAM}/${RoutePath.EDIT}`,
    TRAINING_COPY: `${RoutePath.TRAININGS}/${RoutePath.ID_PARAM}/${RoutePath.COPY}`,
    PLAYS: RoutePath.PLAYS,
    PLAY_DETAIL: `${RoutePath.PLAYS}/${RoutePath.ID_PARAM}`,
    PLAYBOOKS: RoutePath.PLAYBOOKS,
    PLAYBOOK_NEW: `${RoutePath.PLAYBOOKS}/${RoutePath.NEW}`,
    PLAYBOOK_DETAIL: `${RoutePath.PLAYBOOKS}/${RoutePath.ID_PARAM}`,
    PLAYBOOK_EDIT: `${RoutePath.PLAYBOOKS}/${RoutePath.ID_PARAM}/${RoutePath.EDIT}`,
    PLAYBOOK_COPY: `${RoutePath.PLAYBOOKS}/${RoutePath.ID_PARAM}/${RoutePath.COPY}`,

    LOGIN: RoutePath.LOGIN,

    ADMIN: {
        ROOT: RoutePath.ADMIN,
        LOGIN: `${RoutePath.ADMIN}/${RoutePath.LOGIN}`,
        PREVIEW: 'preview',
        DRILL_NEW: `${RoutePath.DRILLS}/${RoutePath.NEW}`,
        DRILL_EDIT: `${RoutePath.DRILLS}/${RoutePath.EDIT}/${RoutePath.ID_PARAM}`,
        PLAYS_NEW: `plays/${RoutePath.NEW}`,
        PLAYS_EDIT: `plays/${RoutePath.EDIT}/${RoutePath.ID_PARAM}`,
    }
} as const;
