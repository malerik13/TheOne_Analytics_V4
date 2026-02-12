import realMockData from './realMockData.json'

const clone = (value) => JSON.parse(JSON.stringify(value))

export const MOCK_DATA = realMockData
export const cloneMock = clone
