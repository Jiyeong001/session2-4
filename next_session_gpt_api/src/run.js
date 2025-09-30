import 'dotenv/config';
import fs from 'fs';
import { AiClient } from './aiClient.js';
import {
    sampleSystemPrompt,
    sampleUserPrompt,
    sampleSchema,
    sentimentSystemPrompt,
    sentimentUserPrompt,
    sentimentSchema,
    categorySystemPrompt,
    categoryUserPrompt,
    categorySchema,
    mappingSystemPrompt,
    mappingUserPrompt,
    mappingSchema,
} from './prompts.js';

const ai = new AiClient({ apiKey: process.env.OPENAI_API_KEY });

// 텍스트 요청
// const sampleText = await ai.askText(
//     '당신은 베테랑 카피라이터다.',
//     '한 방울 에센스 제품의 임팩트있는 헤드라인 3개.',
//     0.7 // temperature (없으면 defaultTemperature 사용)
// );
// console.log(sampleText);

// // JSON 요청
// const sampleJson = await ai.askJson(
//     sampleSystemPrompt,
//     sampleUserPrompt('리니지M', '모험은 우리를 다시 소년으로'),
//     sampleSchema, // schema
//     0.3 // temperature
// );
// console.log(sampleJson);

// 1. CSV 읽기 (기본 fs, split으로 처리)
const fileContent = fs.readFileSync('homework.csv', 'utf-8').trim().split('\n');

// 헤더 제거 후 각 줄에서 날짜와 content 추출
const reviewData = fileContent
    .slice(1)
    .map((line) => {
        const cols = line.split(','); // 단순 split
        const date = cols[0]?.trim();
        const content = cols[2]?.replace(/^"|"$/g, '').trim(); // 큰따옴표 제거
        return { date, content };
    })
    .filter(item => item.content); // 빈 내용 제거

const reviews = reviewData.map(item => item.content);


// 2. 리뷰 긍/부정 분류
function chunkArray(arr, size) {
    const chunks = [];
    for (let i = 0; i < arr.length; i += size) {
        chunks.push(arr.slice(i, i + size));
    }
    return chunks;
}

const reviewChunks = chunkArray(reviews, 10);
const allResults = [];

for (let i = 0; i < reviewChunks.length; i++) {
    const chunk = reviewChunks[i];
    
    const result = await ai.askJson(
        sentimentSystemPrompt,
        sentimentUserPrompt(chunk),
        sentimentSchema,
        0
    );

    allResults.push(...result.results);
}

const positive = allResults.filter((r) => r === 2).length;
const neutral = allResults.filter((r) => r === 1).length;
const negative = allResults.filter((r) => r === 0).length;
const total = allResults.length;
// 기본 감정 분석 결과를 보고서용 변수에 저장
const positiveRate = ((positive / total)*100).toFixed(1);
const neutralRate = ((neutral / total)*100).toFixed(1);
const negativeRate = ((negative / total)*100).toFixed(1);

const positiveReviews = reviews.filter((_, i) => allResults[i] === 2);
const neutralReviews = reviews.filter((_, i) => allResults[i] === 1);
const negativeReviews = reviews.filter((_, i) => allResults[i] === 0);

// 카테고리 분석 진행 (콘솔 출력 최소화)

const posChunks = chunkArray(positiveReviews, 10);
const negChunks = chunkArray(negativeReviews, 10);
// 중립 리뷰도 분석하고 싶다면 아래 주석을 해제하세요
// const neutralChunks = chunkArray(neutralReviews, 10);

let posCategories = [];
let negCategories = [];
// let neutralCategories = [];

for (let i = 0; i < posChunks.length; i++) {
    const result = await ai.askJson(
        categorySystemPrompt,
        categoryUserPrompt(posChunks[i], '긍정'),
        categorySchema,
        0
    );
    posCategories.push(...result.categories);
}

for (let i = 0; i < negChunks.length; i++) {
    const result = await ai.askJson(
        categorySystemPrompt,
        categoryUserPrompt(negChunks[i], '부정'),
        categorySchema,
        0
    );

    negCategories.push(...result.categories);
}

// 중복 제거
const uniquePosCategories = [...new Set(posCategories)];
const uniqueNegCategories = [...new Set(negCategories)];

// 카테고리 분석 완료 - 보고서 생성을 위한 데이터 준비

// 3. 각 리뷰를 카테고리에 매핑하여 비율 계산
let posMappingResults = [];
const posChunksForMapping = chunkArray(positiveReviews, 10);

for (let i = 0; i < posChunksForMapping.length; i++) {
    const result = await ai.askJson(
        mappingSystemPrompt,
        mappingUserPrompt(uniquePosCategories, posChunksForMapping[i], i * 10 + 1),
        mappingSchema,
        0
    );
    posMappingResults.push(...result.mapping);
}

// 부정 리뷰 카테고리 매핑
let negMappingResults = [];
const negChunksForMapping = chunkArray(negativeReviews, 10);

for (let i = 0; i < negChunksForMapping.length; i++) {
    const result = await ai.askJson(
        mappingSystemPrompt,
        mappingUserPrompt(uniqueNegCategories, negChunksForMapping[i], i * 10 + 1),
        mappingSchema,
        0
    );
    negMappingResults.push(...result.mapping);
}

// 긍정 카테고리별 개수 및 비율 계산
const posCategoryCounts = {};
uniquePosCategories.forEach((_, index) => {
    posCategoryCounts[index] = 0;
});

posMappingResults.forEach(mapping => {
    mapping.forEach(categoryIndex => {
        if (posCategoryCounts[categoryIndex - 1] !== undefined) {
            posCategoryCounts[categoryIndex - 1]++;
        }
    });
});

// 부정 카테고리별 개수 및 비율 계산
const negCategoryCounts = {};
uniqueNegCategories.forEach((_, index) => {
    negCategoryCounts[index] = 0;
});

negMappingResults.forEach(mapping => {
    mapping.forEach(categoryIndex => {
        if (negCategoryCounts[categoryIndex - 1] !== undefined) {
            negCategoryCounts[categoryIndex - 1]++;
        }
    });
});

// 카테고리별 비율 데이터 준비 (보고서용)

// 4. 주차별 트렌드 분석

// 주차 계산 함수
function getWeekNumber(dateStr) {
    const date = new Date(dateStr);
    const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
    const daysSinceFirstDay = Math.floor((date - firstDayOfYear) / (24 * 60 * 60 * 1000));
    return Math.ceil((daysSinceFirstDay + firstDayOfYear.getDay() + 1) / 7);
}

// 주차별 데이터 그룹화
const weeklyData = {};
reviewData.forEach((item, index) => {
    const week = getWeekNumber(item.date);
    const sentiment = allResults[index]; // 0: 부정, 1: 중립, 2: 긍정
    
    if (!weeklyData[week]) {
        weeklyData[week] = {
            reviews: [],
            sentiments: [],
            positive: 0,
            neutral: 0,
            negative: 0,
            total: 0
        };
    }
    
    weeklyData[week].reviews.push(item.content);
    weeklyData[week].sentiments.push(sentiment);
    weeklyData[week].total++;
    
    if (sentiment === 2) {
        weeklyData[week].positive++;
    } else if (sentiment === 1) {
        weeklyData[week].neutral++;
    } else {
        weeklyData[week].negative++;
    }
});

// 주차별 데이터 정리
const weeks = Object.keys(weeklyData).sort((a, b) => parseInt(a) - parseInt(b));

// 트렌드 분석 데이터 준비
let trendDirection = '';
let trendChange = 0;
if (weeks.length >= 2) {
    const firstWeek = weeklyData[weeks[0]];
    const lastWeek = weeklyData[weeks[weeks.length-1]];
    
    const firstPositiveRate = (firstWeek.positive / firstWeek.total) * 100;
    const lastPositiveRate = (lastWeek.positive / lastWeek.total) * 100;
    trendChange = lastPositiveRate - firstPositiveRate;
    
    if (trendChange > 5) {
        trendDirection = '긍정적 트렌드';
    } else if (trendChange < -5) {
        trendDirection = '부정적 트렌드';
    } else {
        trendDirection = '안정적 트렌드';
    }
}

// === 최종 분석 보고서 생성 ===
console.log('\n=== 리뷰 분석 보고서 ===\n');

// 1. 전체 개요
console.log(`본 분석은 총 ${total}개의 고객 리뷰를 대상으로 감정 분석, 카테고리 분석, 그리고 시간별 트렌드 분석을 실시한 결과입니다. 분석 기간은 ${weeks.length}주차에 걸쳐 진행되었으며(${weeks[0]}주차~${weeks[weeks.length-1]}주차), 각 리뷰는 긍정, 중립, 부정의 3가지 감정으로 분류되었습니다.\n`);

// 2. 감정 분석 결과
console.log(`감정 분석 결과, 전체 리뷰 중 ${positive}개(${positiveRate}%)가 긍정적 반응을 보였으며, ${negative}개(${negativeRate}%)가 부정적 반응, ${neutral}개(${neutralRate}%)가 중립적 반응을 나타냈습니다. 이는 고객들이 전반적으로 ${positiveRate > negativeRate ? '긍정적인' : positiveRate < negativeRate ? '부정적인' : '중립적인'} 인식을 가지고 있음을 시사합니다.\n`);

// 3. 주요 만족사항 분석
if (uniquePosCategories.length > 0) {
    const topPosCategory = uniquePosCategories[0];
    const topPosCategoryCount = posCategoryCounts[0] || 0;
    const topPosCategoryRate = ((topPosCategoryCount / positiveReviews.length) * 100).toFixed(1);
    
    console.log(`긍정적 리뷰 분석 결과, 고객들이 가장 만족하는 요소는 '${topPosCategory}'로 나타났으며, 이는 전체 긍정 리뷰의 ${topPosCategoryRate}%를 차지합니다. 기타 주요 만족 요인으로는 ${uniquePosCategories.slice(1, 3).join(', ')} 등이 있어, 이러한 강점들을 지속적으로 유지하고 마케팅 포인트로 활용할 필요가 있습니다.\n`);
}

// 4. 주요 불만사항 분석
if (uniqueNegCategories.length > 0) {
    const topNegCategory = uniqueNegCategories[0];
    const topNegCategoryCount = negCategoryCounts[0] || 0;
    const topNegCategoryRate = ((topNegCategoryCount / negativeReviews.length) * 100).toFixed(1);
    
    console.log(`부정적 리뷰에서 가장 빈번하게 언급되는 불만사항은 '${topNegCategory}'로, 전체 부정 리뷰의 ${topNegCategoryRate}%에서 지적되었습니다. 추가적으로 ${uniqueNegCategories.slice(1, 3).join(', ')} 등의 문제점들도 개선이 필요한 영역으로 파악되었습니다. 이러한 불만사항들은 우선적인 개선 대상으로 설정하여 고객 만족도 향상을 도모해야 합니다.\n`);
}

// 5. 시간별 트렌드 분석
if (weeks.length >= 2) {
    console.log(`시간별 트렌드 분석 결과, 분석 기간 동안 고객 만족도는 ${trendDirection}를 보였습니다. 긍정 비율의 변화량은 ${trendChange > 0 ? '+' : ''}${trendChange.toFixed(1)}%p로, ${Math.abs(trendChange) > 5 ? '유의미한' : '안정적인'} 변화를 나타냈습니다. 이러한 트렌드는 ${trendChange > 5 ? '제품이나 서비스의 지속적인 개선 효과를 반영하는 것으로 보이며' : trendChange < -5 ? '개선이 필요한 영역에 대한 즉각적인 대응이 필요함을 시사하며' : '현재 수준의 품질이 일관되게 유지되고 있음을 보여주며'}, 향후 전략 수립에 중요한 참고자료가 될 것입니다.\n`);
}

// 6. 중립 리뷰 해석
if (neutralReviews.length > 0) {
    console.log(`분석 과정에서 ${neutralReviews.length}개의 중립적 리뷰가 확인되었습니다. 이러한 리뷰들은 명확한 만족이나 불만을 표현하지 않는 특성을 가지며, 대표적인 예시로는 "${neutralReviews.slice(0, 2).join('", "')}" 등이 있습니다. 중립 리뷰는 잠재적 개선 기회를 나타낼 수 있으므로, 추가적인 고객 인터뷰나 설문조사를 통한 심층 분석을 권장합니다.\n`);
}

// 7. 결론 및 제언
console.log(`결론적으로, 본 분석을 통해 고객들의 주요 만족 요인과 불만 사항을 명확히 파악할 수 있었으며, 시간에 따른 고객 인식의 변화 패턴도 확인할 수 있었습니다. 향후 ${uniquePosCategories.slice(0, 2).join('과 ')} 등의 강점은 지속적으로 유지하면서, ${uniqueNegCategories.slice(0, 2).join('과 ')} 등의 문제점에 대해서는 우선적인 개선 노력을 기울여야 할 것입니다. 또한 정기적인 리뷰 분석을 통해 고객 만족도 변화를 모니터링하고, 데이터 기반의 의사결정을 지속적으로 실행할 것을 제안합니다.`);
