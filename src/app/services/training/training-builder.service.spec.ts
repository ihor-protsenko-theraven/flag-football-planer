import { TrainingBuilderService } from './training-builder.service';

describe('TrainingBuilderService', () => {
  it('keeps duplicate drills as separate instances when reordering and editing duration', () => {
    const service = new TrainingBuilderService();
    service.setTrainingDrills([
      { instanceId: 'first', drillId: 'same-drill', duration: 10, order: 0 },
      { instanceId: 'second', drillId: 'same-drill', duration: 20, order: 1 }
    ]);
    service.reorderDrills(0, 1);
    service.updateDrillDuration(0, 15);
    expect(service.trainingDrills().map(d => [d.instanceId, d.order, d.duration])).toEqual([
      ['second', 0, 15], ['first', 1, 10]
    ]);
    expect(service.totalDuration()).toBe(25);
  });
  it('ignores invalid durations and reorder indices', () => {
    const service = new TrainingBuilderService();
    service.setTrainingDrills([{ instanceId: 'first', drillId: 'drill', duration: 10, order: 0 }]);
    service.updateDrillDuration(0, NaN);
    service.updateDrillDuration(0, -1);
    service.reorderDrills(-1, 0);
    service.reorderDrills(0, 2);
    expect(service.totalDuration()).toBe(10);
    expect(service.trainingDrills()).toHaveLength(1);
  });
});
