// rub targets stay at least 1.6 tiles from ink that has to survive (a rub erases a 1.5 radius).
export const PLANS = {
  1: [{goto:{p:5.5,e:5.5}},{rubV:[6,6.9,3.6]},{stroke:[6.5,8.9]},{goto:{p:8.5}},{stroke:[8.7,11.2]},{goto:{p:14.4,e:13.4}}],
  2: [{goto:{e:4.5}},{rubV:[3,6.9,3.6]},{goto:{p:6.5}},{stroke:[7.4,9.9]},{stroke:[9.7,12.2]},{goto:{e:13.4}},{goto:{p:2.5}}],
  3: [{goto:{p:3.4}},{stroke:[4.5,7.0]},{goto:{p:5.5}},{stroke:[6.8,9.3]},{goto:{e:9.5}},{rubV:[10,6.9,3.6]},{goto:{p:14.4}},{goto:{e:1.4}}],
  4: [{goto:{e:4.5}},{rubV:[5,6.9,3.6]},{goto:{p:7.1}},{draw:[[7.6,8.05],[8.75,6.92]]},{goto:{p:9.5}},{goto:{e:10.4}},{goto:{p:14.4}},{goto:{e:6.4}}],
  5: [{goto:{p:2.4}},{stroke:[2.5,4.6]},{goto:{p:5.4,e:5.4}},{rub:[3.5,8]},{stroke:[6.5,8.6]},{goto:{p:9.4,e:9.4}},{rub:[7.5,8]},{stroke:[10.5,12.6]},{goto:{p:14.4,e:13.4}}],
  6: [{goto:{p:2.6}},{stroke:[3.4,5.6]},{goto:{p:6.5,e:6.5}},{rubV:[8,6.9,4.6]},{goto:{p:14.4,e:13.4}}],
  7: [{goto:{e:3.4}},{rubV:[4,6.9,3.6]},{goto:{p:6.0}},{stroke:[6.4,8.9]},{goto:{p:9.5,e:9.5}},{rubV:[11,6.9,4.6]},{goto:{p:14.4,e:13.4}}],
  8: [{goto:{p:2.6}},{stroke:[3.4,5.6]},{goto:{p:5.5,e:5.5}},{rubV:[7,6.9,4.6]},{waitGate:1.4},{goto:{p:7.4,e:7.4}},{goto:{p:9.5,e:9.5}},{stroke:[10.4,12.9]},{goto:{p:14.4,e:13.4}}],
  9: [{goto:{e:3.5}},{rubV:[3,6.9,3.6]},{goto:{p:4.4}},{stroke:[4.5,6.6]},{goto:{p:7.5,e:7.5}},{goto:{e:8.2}},{goto:{e:11.3}},{goto:{p:13.3}},{goto:{e:12.4}},{goto:{p:14.4}}],
  10: [{goto:{e:2.6}},{rubV:[3,6.9,3.6]},{goto:{p:2.6}},{stroke:[4.4,6.6]},{goto:{e:4.2}},{goto:{p:9.3}},{goto:{e:10.3}},{goto:{p:14.4,e:13.4}}],
  11: [{goto:{e:3.5}},{rubV:[4,6.9,3.6]},{goto:{p:5.4}},{stroke:[5.5,7.6]},{goto:{e:8.4}},{goto:{p:14.4}},{goto:{e:1.4}}],
  12: [{goto:{e:2.4}},{rubV:[3,6.9,3.6]},{goto:{p:4.2}},{stroke:[4.4,6.6]},{goto:{p:7.5,e:7.5}},{rubV:[9,6.9,4.6]},{goto:{p:10.5}},{goto:{e:11.4}},{goto:{p:12.3}},{goto:{e:13.4}},{goto:{p:14.4}}],
  13: [{goto:{e:5.5}},{rubV:[7,10,4.0]},{goto:{p:6.3}},{stroke:[6.6,9.0]},{goto:{p:8.4}},{stroke:[8.8,11.2]},{goto:{p:11.4}},{goto:{e:11.4}},{goto:{e:12.4}},{goto:{p:15.4}},{goto:{e:15.4}},{goto:{p:21.4,e:20.4}}],
  14: [{goto:{e:5.5}},{rubV:[6,10,3.0]},{goto:{p:6.3}},{stroke:[6.6,9.0]},{goto:{p:8.4}},{stroke:[8.8,11.2]},{goto:{p:11.4}},{goto:{e:11.4}},{goto:{p:19.4,e:19.4}},{goto:{e:19.4}},{goto:{p:21.4}},{goto:{e:21.4}},{goto:{p:24.4,e:23.4}}],
  15: [{goto:{e:4.5}},{rubV:[5,10,3.0]},{goto:{p:5.3}},{stroke:[5.6,8.0]},{goto:{p:7.4}},{stroke:[7.8,10.2]},{goto:{p:10.4}},{goto:{e:11.4}},{goto:{p:13.4}},{goto:{e:13.4}},{waitGate:0.9},{goto:{p:17.4,e:17.4}},{goto:{p:20.4,e:19.4}}],
};
