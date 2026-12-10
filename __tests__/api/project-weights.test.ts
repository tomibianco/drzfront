import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { projectWeightsService } from '@/lib/api/project-weights';
import { apiClient } from '@/lib/api/client';

vi.mock('@/lib/api/client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    downloadFile: vi.fn(),
  },
}));

beforeEach(() => vi.clearAllMocks());

describe('projectWeightsService', () => {
  it('lee la ponderación del proyecto', async () => {
    (apiClient.get as Mock).mockResolvedValue({ projectId: 'p1', isDefault: true, categories: [] });
    const result = await projectWeightsService.get('p1');
    expect(apiClient.get).toHaveBeenCalledWith('/project-weights/p1');
    expect(result.isDefault).toBe(true);
  });

  it('guarda la ponderación completa con PUT', async () => {
    const body = {
      categories: [{ category: 'bessMallaPat' as const, weight: 100 }],
      items: [{ category: 'bessMallaPat' as const, subActivity: 'Zanjeo', component: '', weight: 100 }],
    };
    await projectWeightsService.save('p1', body);
    expect(apiClient.put).toHaveBeenCalledWith('/project-weights/p1', body);
  });

  it('vuelve a la base con DELETE', async () => {
    await projectWeightsService.reset('p1');
    expect(apiClient.delete).toHaveBeenCalledWith('/project-weights/p1');
  });

  it('descarga la plantilla precargada del proyecto', async () => {
    await projectWeightsService.downloadTemplate('p1');
    expect(apiClient.downloadFile).toHaveBeenCalledWith(
      '/project-weights/p1/template', 'Plantilla_Ponderacion_BESS.xlsx',
    );
  });

  it('importa la plantilla como multipart', async () => {
    const file = new File(['x'], 'pond.xlsx');
    await projectWeightsService.importTemplate('p1', file);
    const [url, body] = (apiClient.post as Mock).mock.calls[0];
    expect(url).toBe('/project-weights/p1/import');
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get('file')).toBe(file);
  });
});
