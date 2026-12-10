import { apiClient } from './client';
import type { ProjectWeights, ProjectWeightsUpdate, WeightsImportResult } from '@/lib/types';

const ENDPOINT = '/project-weights';

/**
 * Ponderación de actividades de un proyecto BESS.
 *
 * Solar tiene ponderación fija (la del documento del cliente) y el backend
 * responde 400. En BESS cada proyecto arranca con la base y se puede ajustar
 * en dos niveles: actividad (% del proyecto) y sub-actividad (% dentro de la
 * actividad). El backend normaliza las sumas.
 */
export const projectWeightsService = {
  async get(projectId: string): Promise<ProjectWeights> {
    return apiClient.get<ProjectWeights>(`${ENDPOINT}/${projectId}`);
  },

  /** Reemplaza la ponderación entera (tienen que ir todas las filas). */
  async save(projectId: string, data: ProjectWeightsUpdate): Promise<ProjectWeights> {
    return apiClient.put<ProjectWeights>(`${ENDPOINT}/${projectId}`, data);
  },

  /** Vuelve a la ponderación base. */
  async reset(projectId: string): Promise<ProjectWeights> {
    return apiClient.delete<ProjectWeights>(`${ENDPOINT}/${projectId}`);
  },

  /** Plantilla precargada con la ponderación vigente del proyecto. */
  async downloadTemplate(projectId: string): Promise<void> {
    await apiClient.downloadFile(
      `${ENDPOINT}/${projectId}/template`,
      'Plantilla_Ponderacion_BESS.xlsx',
    );
  },

  /** Importa la plantilla completada. Todo o nada: 422 con `errors` si algo no cierra. */
  async importTemplate(projectId: string, file: File): Promise<WeightsImportResult> {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post<WeightsImportResult>(`${ENDPOINT}/${projectId}/import`, formData);
  },
};
