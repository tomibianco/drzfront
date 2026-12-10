import { describe, it, expect } from 'vitest';
import {
  ACTIVITY_CATEGORIES,
  activityCategoriesFor,
  categoryBelongsTo,
  filterCategoriesFor,
  requiresComponent,
} from '@/lib/constants/activities';

// La sincronía con el backend (ids, sub-actividades, unidades) la verifica
// tests/test_activity_catalog.py en drzback. Acá, los helpers por tipo.
describe('catálogo por tipo de proyecto', () => {
  it('Solar y BESS ofrecen catálogos distintos, con "Otras" al final', () => {
    const solar = activityCategoriesFor('solar').map((c) => c.id);
    const bess = activityCategoriesFor('bess').map((c) => c.id);
    expect(solar).toContain('hincado');
    expect(solar).not.toContain('bessMallaPat');
    expect(bess[0]).toBe('bessMovimientoSuelos');
    expect(bess).not.toContain('hincado');
    expect(solar.at(-1)).toBe('otras');
    expect(bess.at(-1)).toBe('otras');
  });

  it('sin tipo se asume Solar (proyectos previos a BESS)', () => {
    expect(activityCategoriesFor(undefined)).toEqual(activityCategoriesFor('solar'));
  });

  it('las búsquedas por id encuentran las categorías de los dos catálogos', () => {
    expect(ACTIVITY_CATEGORIES.hincado.label).toBe('Hincado');
    expect(ACTIVITY_CATEGORIES.bessMontajeEquipos.label).toBe('Montaje de Equipos y Conexionado');
  });

  it('cada categoría pertenece solo a su tipo, salvo "Otras"', () => {
    expect(categoryBelongsTo('hincado', 'bess')).toBe(false);
    expect(categoryBelongsTo('bessMallaPat', 'solar')).toBe(false);
    expect(categoryBelongsTo('otras', 'bess')).toBe(true);
    expect(categoryBelongsTo('otras', 'solar')).toBe(true);
  });

  it('el equipo es obligatorio solo en Montaje de Equipos BESS', () => {
    expect(requiresComponent('bessMontajeEquipos')).toBe(true);
    expect(requiresComponent('obraElectrica')).toBe(false);
  });

  it('los filtros juntan los tipos presentes sin repetir "Otras"', () => {
    const both = filterCategoriesFor(['bess', 'solar']).map((c) => c.id);
    expect(both.filter((id) => id === 'otras')).toHaveLength(1);
    expect(both.indexOf('hincado')).toBeLessThan(both.indexOf('bessMallaPat'));
    const onlyBess = filterCategoriesFor(['bess'], { includeCustom: false }).map((c) => c.id);
    expect(onlyBess).toHaveLength(8);
  });
});
