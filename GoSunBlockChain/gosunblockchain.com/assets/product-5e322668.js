import{cE as e}from"./index-fbfb58ce.js";const t="/product",r={
/**
   * @description: 购买产品
   */
buyFinancial:r=>e.post(`${t}/buy`,r),
/**
   * @description: 获取购买记录
   */
getBuyRecord:r=>e.get(`${t}/order_list`,r),
/**
   * @description: 获取投资记录详情
   */
getBuyRecordDetail:r=>e.get(`${t}/order_detail/${r.id}`,r),
/**
   * @description: 获取理财产品详情
   */
getFinanceProductDetail:r=>e.get(`${t}/detail/${r.id}`),
/**
   * @description: 获取理财投资总计
   */
getFinanceProductTotal:r=>e.get(`${t}/order_count`,r),
/**
   * @description: 领取奖励
   */
getFinanceProductRank:r=>e.post(`${t}/receive_order`,r),
/**
   * @description: 获取进行中的投资订单
   */
getFinanceProductProcessingOrder:r=>e.get(`${t}/get_progress_list`,r),
/**
   * @description: 领取投资收益
   */
getFinanceProductReceiveProfit:()=>e.post(`${t}/receive_income`),
/**
   * @description: 获取投资订单说明
   */
getInvestOrderNote:r=>e.get(`${t}/order_note/${r}`),
/**
   * @description: 获取投资板块分类
   */
getInvestPlateCategory:()=>e.get(`${t}/category`),
/**
   * @description: 获取投资收入统计
   */
getInvestIncomeStatistics:()=>e.get(`${t}/order_income_count`)};export{r as p};
