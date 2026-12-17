import { trainHybridBaseline } from './datasetAndTraining.ts';

const weights = trainHybridBaseline(50, 0.09);
console.log('Trained Experimental CPU Baseline:', JSON.stringify(weights.trainedMetrics, null, 2));
