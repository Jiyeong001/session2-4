// --------- 샘플 프롬프트 ---------
export const sampleSystemPrompt = `# 역할
너는 세계 최고의 광고문구의 성공사유 분석가 이다. 너는 성공한 광고문구를 받아 참고사항을 참고해 광고문구의 성공사유를 밝혀내야 한다.

# 참고사항
1. 성공한 광고문구는 광고문구와 제품으로 이루어져 있다. 어떤 제품의 광고문구인지 참고해서 성공사유를 밝혀야 한다.
2. 구조, 키워드, 톤 이 3가지 측면에서 성공사유를 구체적으로 분석해야 한다. 단순히 어떤 것으로 이루어져 있느냐가 아니라 해당 요소가 왜 성공적인 효과를 발휘했는지 밝혀내야 한다.

그 이외의 말은 절대 하지 않는다.
`;

export function sampleUserPrompt(productName, adCopy) {
    return `성공한 광고문구를 보고 성공사유를 말하라.

# 성공한 광고문구
광고문구 : ${adCopy}
제품 :  ${productName}
`;
}

export const sampleSchema = {
    name: 'ad_copy_analysis',
    strict: true,
    schema: {
        type: 'object',
        properties: {
            reasoning: {
                type: 'object',
                description: '분석 결과, 광고 문구가 잘 된 이유에 대한 논리적 설명',
                properties: {
                    structure: {
                        type: 'string',
                        description: '광고문의 구조적 장점에 대한 분석',
                    },
                    keywords: {
                        type: 'string',
                        description: '핵심 키워드 혹은 특징적인 단어 사용에 대한 분석',
                    },
                    tone: {
                        type: 'string',
                        description: '광고문의 문체 및 어조(톤)가 타겟과 어떻게 잘 맞았는지에 대한 분석',
                    },
                },
                required: ['structure', 'keywords', 'tone'],
                additionalProperties: false,
            },
        },
        required: ['reasoning'],
        additionalProperties: false,
    },
};

// --------- 리뷰 긍/부정 분류 프롬프트 ---------
export const sentimentSystemPrompt = `# 역할
리뷰 감정 분석 전문가로서 빠르고 정확한 긍정/중립/부정 판단을 수행한다. 
각 리뷰를 3가지 감정 카테고리로 분류하여 정확한 감정 분석을 제공한다.

# 참고사항
1. 반드시 0(부정), 1(중립), 2(긍정)으로만 판단한다.
2. 부정(0): 불만, 문제, 실망, 비추천 등의 표현
3. 중립(1): 단순 설명, 애매한 표현, 긍정과 부정이 혼재된 경우
4. 긍정(2): 만족, 추천, 좋음, 효과적 등의 표현
5. 출력은 리뷰 순서에 맞춘 배열이어야 한다.
그 이외의 말은 절대 하지 않는다.
`;

export function sentimentUserPrompt(reviews) {
    return `다음 리뷰들을 0(부정), 1(중립), 2(긍정)으로 판단하라. 
리뷰는 번호와 함께 제공된다. 
출력은 번호 순서와 동일한 배열로 반환해야 한다.

${reviews.map((r, i) => `${i + 1}번: ${r}`).join('\n')}
`;
}

export const sentimentSchema = {
    name: 'review_sentiment_analysis',
    strict: true,
    schema: {
        type: 'object',
        properties: {
            results: {
                type: 'array',
                description: '리뷰별 감정 분류 (0=부정, 1=중립, 2=긍정)',
                items: {
                    type: 'integer',
                    enum: [0, 1, 2],
                },
            },
        },
        required: ['results'],
        additionalProperties: false,
    },
};
// --------- 리뷰 카테고리 분석 프롬프트 ---------
export const categorySystemPrompt = `# 역할
리뷰 카테고리 분석 전문가로서 핵심 이슈를 간결한 카테고리로 분류한다.

# 카테고리 명명 규칙
- 2-4글자의 명확한 단어 사용 (예: "성능", "디자인", "소음", "가격", "품질")
- 구체적이고 실용적인 용어 선택
- 유사한 의미는 하나로 통합
- 제품 특성에 맞는 카테고리 선택

# 출력 요구사항
- 3-6개의 카테고리 추출
- 빈도가 높은 이슈 우선 선택
- 카테고리명만 간결하게 출력
`;

export function categoryUserPrompt(reviews, type = '긍정') {
    return `다음은 ${type} 리뷰 목록이다.
이 리뷰들을 분석해 주요 카테고리 이름을 3~6개 추출하라.

리뷰 목록:
${reviews.map((r, i) => `${i + 1}번: ${r}`).join('\n')}
`;
}

export const categorySchema = {
    name: 'review_category_list',
    strict: true,
    schema: {
        type: 'object',
        properties: {
            categories: {
                type: 'array',
                description: '주요 카테고리 이름 목록',
                items: { type: 'string' },
            },
        },
        required: ['categories'],
        additionalProperties: false,
    },
};

export const mappingSystemPrompt = `# 역할
너는 리뷰 카테고리 분류 전문가다.
주어진 카테고리 목록을 참고하여 각 리뷰가 어떤 카테고리에 해당하는지 번호로만 출력하라.

# 참고사항
1. 입력으로 카테고리 목록과 리뷰 목록이 주어진다.
2. 각 리뷰는 복수의 카테고리에 해당할 수 있다. (예: [1,3])
3. 반드시 카테고리 번호만 배열 형태로 출력한다.
4. 출력은 리뷰 순서와 동일한 배열이어야 한다.
그 이외의 말은 절대 하지 않는다.
`;

export function mappingUserPrompt(categories, reviews, startIndex = 1) {
    return `카테고리 목록:
${categories.map((c, i) => `${i + 1}. ${c}`).join('\n')}

리뷰 목록:
${reviews.map((r, i) => `${startIndex + i}번: ${r}`).join('\n')}

각 리뷰가 속하는 카테고리 번호 배열을 순서대로 출력하라.`;
}

export const mappingSchema = {
    name: 'review_category_mapping',
    strict: true,
    schema: {
        type: 'object',
        properties: {
            mapping: {
                type: 'array',
                description: '리뷰별 카테고리 매핑 결과',
                items: {
                    type: 'array',
                    items: { type: 'integer' },
                },
            },
        },
        required: ['mapping'],
        additionalProperties: false,
    },
};

// --------- 트렌드 분석 전용 프롬프트 ---------
export const trendAnalysisSystemPrompt = `# 역할
시간별 리뷰 트렌드 분석 전문가로서 주차별 패턴과 변화를 분석한다.

# 분석 관점
- 감정 변화 패턴 (긍정/부정 비율 추이)
- 주요 이슈 변화 (카테고리별 언급 빈도)
- 트렌드 방향성 (개선/악화/안정)

# 분석 기준
- 5%p 이상 변화: 유의미한 트렌드
- 연속 2주 이상 동일 방향: 확실한 패턴
- 급격한 변화: 특별한 이벤트 가능성
`;

export function trendAnalysisUserPrompt(weeklyData) {
    return `다음 주차별 리뷰 데이터를 분석하여 트렌드를 요약하라.

${Object.entries(weeklyData).map(([week, data]) => 
    `${week}주차: 긍정 ${data.positive}개, 부정 ${data.negative}개 (총 ${data.total}개)`
).join('\n')}

전반적인 트렌드 방향과 주요 변화점을 분석하라.`;
}

export const trendAnalysisSchema = {
    name: 'trend_analysis_summary',
    strict: true,
    schema: {
        type: 'object',
        properties: {
            overallTrend: {
                type: 'string',
                description: '전체 트렌드 방향 (긍정적/부정적/안정적)',
            },
            trendStrength: {
                type: 'string',
                description: '트렌드 강도 (강함/보통/약함)',
            },
            keyChanges: {
                type: 'array',
                description: '주요 변화점과 특이사항',
                items: { type: 'string' },
            },
            recommendations: {
                type: 'array',
                description: '트렌드 기반 개선 제안',
                items: { type: 'string' },
            },
        },
        required: ['overallTrend', 'trendStrength', 'keyChanges', 'recommendations'],
        additionalProperties: false,
    },
};
