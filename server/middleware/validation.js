const { body, param, query, validationResult } = require('express-validator');

/**
 * 验证结果检查中间件
 */
const validate = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        const error = new Error('数据验证失败');
        error.name = 'ValidationError';
        error.details = errors.array();
        return next(error);
    }
    next();
};

/**
 * 日期格式验证
 */
const isValidDate = (value) => {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(value)) return false;
    const date = new Date(value);
    return date instanceof Date && !isNaN(date);
};

/**
 * 验证规则 - 演讲者
 */
const speakerValidation = [
    body('name')
        .trim()
        .notEmpty().withMessage('演讲者姓名不能为空')
        .isLength({ max: 100 }).withMessage('演讲者姓名不能超过100个字符'),
    body('title')
        .optional()
        .trim()
        .isLength({ max: 100 }).withMessage('职位不能超过100个字符'),
    body('theme_ids')
        .optional(),
    validate
];

/**
 * 验证规则 - 主题
 */
const themeValidation = [
    body('title')
        .trim()
        .notEmpty().withMessage('主题标题不能为空')
        .isLength({ max: 200 }).withMessage('主题标题不能超过200个字符'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 1000 }).withMessage('主题描述不能超过1000个字符'),
    validate
];

/**
 * 验证规则 - 歌曲
 */
const songValidation = [
    body('title')
        .trim()
        .notEmpty().withMessage('歌曲标题不能为空')
        .isLength({ max: 200 }).withMessage('歌曲标题不能超过200个字符'),
    body('key')
        .optional()
        .trim()
        .isLength({ max: 10 }).withMessage('调号不能超过10个字符'),
    body('lyrics')
        .optional()
        .trim()
        .isLength({ max: 10000 }).withMessage('歌词不能超过10000个字符'),
    validate
];

/**
 * 验证规则 - 排班
 */
const scheduleValidation = [
    body('date')
        .notEmpty().withMessage('日期不能为空')
        .custom(isValidDate).withMessage('日期格式必须为 YYYY-MM-DD'),
    body('original_date')
        .optional({ values: 'falsy' })
        .custom(isValidDate).withMessage('原日期格式必须为 YYYY-MM-DD'),
    body('speaker_id')
        .optional()
        .isInt({ min: 0 }).withMessage('演讲者ID必须是正整数或0'),
    body('theme_id')
        .optional()
        .isInt({ min: 0 }).withMessage('主题ID必须是正整数或0'),
    body('song_id')
        .optional()
        .isInt({ min: 0 }).withMessage('歌曲ID必须是正整数或0'),
    body('is_custom_speaker')
        .optional()
        .isInt({ min: 0, max: 1 }).withMessage('is_custom_speaker必须是0或1'),
    validate
];

/**
 * 验证规则 - 批量生成排班
 */
const batchScheduleValidation = [
    body('dates')
        .isArray({ min: 1, max: 366 }).withMessage('日期列表不能为空且最多366天'),
    body('dates.*')
        .custom(isValidDate).withMessage('日期格式必须为 YYYY-MM-DD'),
    body('speaker_id')
        .optional()
        .isInt({ min: 0 }).withMessage('演讲者ID必须是正整数或0'),
    body('theme_id')
        .optional()
        .isInt({ min: 0 }).withMessage('主题ID必须是正整数或0'),
    body('song_id')
        .optional()
        .isInt({ min: 0 }).withMessage('歌曲ID必须是正整数或0'),
    body('is_onsite')
        .optional()
        .isInt({ min: 0, max: 1 }).withMessage('is_onsite必须是0或1'),
    body('overwrite')
        .optional()
        .isBoolean().withMessage('overwrite必须是布尔值'),
    validate
];

/**
 * 验证规则 - 登录
 */
const loginValidation = [
    body('username')
        .trim()
        .notEmpty().withMessage('用户名不能为空')
        .isLength({ min: 2, max: 50 }).withMessage('用户名长度必须在2-50个字符之间'),
    body('password')
        .notEmpty().withMessage('密码不能为空')
        .isLength({ min: 6 }).withMessage('密码长度至少6个字符'),
    validate
];

/**
 * 验证规则 - 用户创建
 */
const userValidation = [
    body('username')
        .trim()
        .notEmpty().withMessage('用户名不能为空')
        .isLength({ min: 2, max: 50 }).withMessage('用户名长度必须在2-50个字符之间')
        .matches(/^[a-zA-Z0-9_]+$/).withMessage('用户名只能包含字母、数字和下划线'),
    body('password')
        .notEmpty().withMessage('密码不能为空')
        .isLength({ min: 6, max: 100 }).withMessage('密码长度必须在6-100个字符之间'),
    validate
];

/**
 * 验证规则 - 密码修改
 */
const passwordValidation = [
    body('password')
        .notEmpty().withMessage('密码不能为空')
        .isLength({ min: 6, max: 100 }).withMessage('密码长度必须在6-100个字符之间'),
    validate
];

/**
 * 验证规则 - ID参数
 */
const idValidation = [
    param('id')
        .isInt({ min: 1 }).withMessage('ID必须是正整数'),
    validate
];

/**
 * 验证规则 - 日期参数
 */
const dateValidation = [
    param('date')
        .custom(isValidDate).withMessage('日期格式必须为 YYYY-MM-DD'),
    validate
];

/**
 * 验证规则 - 年月查询参数
 */
const yearMonthValidation = [
    query('year')
        .isInt({ min: 2000, max: 2100 }).withMessage('年份必须在2000-2100之间'),
    query('month')
        .isInt({ min: 0, max: 11 }).withMessage('月份必须在0-11之间'),
    validate
];

module.exports = {
    validate,
    speakerValidation,
    themeValidation,
    songValidation,
    scheduleValidation,
    batchScheduleValidation,
    loginValidation,
    userValidation,
    passwordValidation,
    idValidation,
    dateValidation,
    yearMonthValidation
};
