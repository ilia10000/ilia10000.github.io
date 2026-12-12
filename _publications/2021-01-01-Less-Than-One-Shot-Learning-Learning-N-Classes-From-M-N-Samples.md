---
layout: paper
collection: publications
permalink: /publication/2021-01-01-Less-Than-One-Shot-Learning-Learning-N-Classes-From-M-N-Samples
robots: index, follow
sitemap: true
title: '‘Less Than One’-Shot Learning: Learning N Classes From M<N Samples'
authors:
- Ilia Sucholutsky
- Matthias Schonlau
venue: Proceedings of the AAAI Conference on Artificial Intelligence
year: 2021
paperurl: https://ojs.aaai.org/index.php/AAAI/article/view/17171
arxiv: https://arxiv.org/abs/2009.08449
doi: 10.1609/aaai.v35i11.17171
code: https://github.com/ilia10000/SLkNN
keywords:
- LO-shot Learning
summary: Two examples can separate three classes when each example carries a probability for every
  class. The authors show how to choose those probabilities for a nearest-neighbor classifier. The
  result depends on the labels and the positions of the examples.
abstract: Deep neural networks require large training sets but suffer from high computational cost
  and long training times. Training on much smaller training sets while maintaining nearly the same
  accuracy would be very beneficial. In the few-shot learning setting, a model must learn a new class
  given only a small number of samples from that class. One-shot learning is an extreme form of few-shot
  learning where the model must learn a new class from a single example. We propose the ‘less than
  one’-shot learning task where models must learn N new classes given only M < N examples and we show
  that this is achievable with the help of soft labels. We use a soft-label generalization of the
  k-Nearest Neighbors classifier to explore the intricate decision landscapes that can be created
  in the ‘less than one’-shot learning setting. We analyze these decision landscapes to derive theoretical
  lower bounds for separating N classes using M < N soft-label samples and investigate the robustness
  of the resulting systems. Our code, the appendix, and a live web demo can be found at https://github.com/ilia10000/SLkNN
---
