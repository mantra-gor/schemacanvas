import { apiRequest } from '@/context/storage-context/storage-api';
import type { ProjectSchema, ProjectSources } from './project-source';

/** The server of this package looks into the project it runs in. */
export const projectApi = {
    list: () => apiRequest<ProjectSources>('GET', '/project'),

    /** One of the sources in the list, or a database by its address */
    read: (source: { id: string } | { address: string }) =>
        apiRequest<ProjectSchema>('POST', '/project', source),
};
