const express = require('express');

/**
 * 全局错误处理中间件
 */
const errorHandler = (err, req, res, next) => {
    // 记录错误日志
    console.error('Error:', {
        message: err.message,
        stack: err.stack,
        url: req.url,
        method: req.method,
        timestamp: new Date().toISOString()
    });

    // 数据库错误
    if (err.message && err.message.includes('SQLITE')) {
        return res.status(500).json({
            error: '数据库操作失败',
            details: process.env.NODE_ENV === 'development' ? err.message : undefined
        });
    }

    // JWT错误
    if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({ error: '无效的认证令牌' });
    }

    if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ error: '认证令牌已过期' });
    }

    // 验证错误
    if (err.name === 'ValidationError') {
        return res.status(400).json({
            error: '数据验证失败',
            details: err.details || err.message
        });
    }

    // 默认错误
    const statusCode = err.statusCode || 500;
    const message = err.message || '服务器内部错误';

    res.status(statusCode).json({
        error: message,
        details: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
};

/**
 * 404错误处理
 */
const notFoundHandler = (req, res) => {
    res.status(404).json({
        error: '请求的资源不存在',
        path: req.url
    });
};

/**
 * 异步路由错误包装器
 */
const asyncHandler = (fn) => {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
};

module.exports = {
    errorHandler,
    notFoundHandler,
    asyncHandler
};
