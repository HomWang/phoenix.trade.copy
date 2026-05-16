/**
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at

 * http://www.apache.org/licenses/LICENSE-2.0

 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import type Nullable from "../../common/Nullable";

import OverlayImp, {
  type OverlayTemplate,
  type OverlayConstructor,
  type OverlayInnerConstructor,
} from "../../component/Overlay";

import fibonacciLine from "./fibonacciLine";
import horizontalRayLine from "./horizontalRayLine";
import horizontalSegment from "./horizontalSegment";
import horizontalStraightLine from "./horizontalStraightLine";
import parallelStraightLine from "./parallelStraightLine";
import priceChannelLine from "./priceChannelLine";
import priceLine from "./priceLine";
import rayLine from "./rayLine";
import segment from "./segment";
import straightLine from "./straightLine";
import verticalRayLine from "./verticalRayLine";
import verticalSegment from "./verticalSegment";
import verticalStraightLine from "./verticalStraightLine";

import arrow from "./arrow";
import rectangle from "./rectangle";
import circle from "./circle";
import triangle from "./triangle";
import ruler from "./ruler";
import simpleAnnotation from "./simpleAnnotation";
import simpleTag from "./simpleTag";
import tradeTag from "./tradeTag";

// Wave patterns
import threeWaves from "./threeWaves";
import fiveWaves from "./fiveWaves";
import eightWaves from "./eightWaves";
import anyWaves from "./anyWaves";

// Fibonacci tools
import fibonacciCircle from "./fibonacciCircle";
import fibonacciExtension from "./fibonacciExtension";
import fibonacciSegment from "./fibonacciSegment";
import fibonacciSpeedResistanceFan from "./fibonacciSpeedResistanceFan";
import fibonacciSpiral from "./fibonacciSpiral";

// Advanced patterns
import abcd from "./abcd";
import xabcd from "./xabcd";
import gannBox from "./gannBox";

// 自定义交易线
import positionLine from "./positionLine";
import tpslLine from "./tpslLine";
import tradingLine from "./tradingLine";
import liquidationCurve from "./liquidationCurve.ts";

const overlays: Record<string, OverlayInnerConstructor> = {};

const extensions = [
  fibonacciLine,
  horizontalRayLine,
  horizontalSegment,
  horizontalStraightLine,
  parallelStraightLine,
  priceChannelLine,
  priceLine,
  rayLine,
  segment,
  straightLine,
  verticalRayLine,
  verticalSegment,
  verticalStraightLine,
  arrow,
  rectangle,
  circle,
  triangle,
  ruler,
  simpleAnnotation,
  simpleTag,
  tradeTag,
  // Wave patterns
  threeWaves,
  fiveWaves,
  eightWaves,
  anyWaves,
  // Fibonacci tools
  fibonacciCircle,
  fibonacciExtension,
  fibonacciSegment,
  fibonacciSpeedResistanceFan,
  fibonacciSpiral,
  // Advanced patterns
  abcd,
  xabcd,
  gannBox,
  // 自定义交易线
  positionLine,
  tpslLine,
  tradingLine,
  liquidationCurve,
];

extensions.forEach(template => {
  overlays[template.name] = OverlayImp.extend(template as any) as any;
});

function registerOverlay<E = unknown>(template: OverlayTemplate<E>): void {
  overlays[template.name] = OverlayImp.extend(template as any) as any;
}

function getOverlayInnerClass(name: string): Nullable<OverlayInnerConstructor> {
  return overlays[name] ?? null;
}

function getOverlayClass(name: string): Nullable<OverlayConstructor> {
  return overlays[name] ?? null;
}

function getSupportedOverlays(): string[] {
  return Object.keys(overlays);
}

export {
  registerOverlay,
  getOverlayClass,
  getOverlayInnerClass,
  getSupportedOverlays,
};
