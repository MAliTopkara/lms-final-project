/**
 * Password Policy Utility
 * Validates password against security requirements
 */

const PASSWORD_RULES = {
    minLength: 8,
    requireUppercase: true,
    requireLowercase: true,
    requireNumber: true,
    requireSpecialChar: true,
    specialChars: '!@#$%^&*()_+-=[]{}|;:,.<>?'
};

/**
 * Validate password against policy rules
 * @param {string} password - Password to validate
 * @returns {object} - { valid: boolean, errors: string[], strength: number }
 */
const validatePassword = (password) => {
    const errors = [];
    let strength = 0;

    if (!password || typeof password !== 'string') {
        return { valid: false, errors: ['Şifre gereklidir'], strength: 0 };
    }

    // Minimum length check
    if (password.length < PASSWORD_RULES.minLength) {
        errors.push(`Şifre en az ${PASSWORD_RULES.minLength} karakter olmalıdır`);
    } else {
        strength += 20;
        if (password.length >= 12) strength += 10;
        if (password.length >= 16) strength += 10;
    }

    // Uppercase check
    if (PASSWORD_RULES.requireUppercase && !/[A-Z]/.test(password)) {
        errors.push('Şifre en az bir büyük harf içermelidir (A-Z)');
    } else if (/[A-Z]/.test(password)) {
        strength += 15;
    }

    // Lowercase check
    if (PASSWORD_RULES.requireLowercase && !/[a-z]/.test(password)) {
        errors.push('Şifre en az bir küçük harf içermelidir (a-z)');
    } else if (/[a-z]/.test(password)) {
        strength += 15;
    }

    // Number check
    if (PASSWORD_RULES.requireNumber && !/[0-9]/.test(password)) {
        errors.push('Şifre en az bir rakam içermelidir (0-9)');
    } else if (/[0-9]/.test(password)) {
        strength += 20;
    }

    // Special character check
    const specialCharRegex = /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/;
    if (PASSWORD_RULES.requireSpecialChar && !specialCharRegex.test(password)) {
        errors.push('Şifre en az bir özel karakter içermelidir (!@#$%^&*)');
    } else if (specialCharRegex.test(password)) {
        strength += 20;
    }

    return {
        valid: errors.length === 0,
        errors,
        strength: Math.min(strength, 100)
    };
};

/**
 * Get password strength label
 * @param {number} strength - Strength percentage (0-100)
 * @returns {object} - { label: string, color: string }
 */
const getPasswordStrengthLabel = (strength) => {
    if (strength < 40) return { label: 'Zayıf', color: 'red' };
    if (strength < 60) return { label: 'Orta', color: 'orange' };
    if (strength < 80) return { label: 'İyi', color: 'yellow' };
    return { label: 'Güçlü', color: 'green' };
};

/**
 * Get password policy rules for frontend display
 * @returns {object[]} - Array of rule objects
 */
const getPasswordRules = () => [
    { id: 'minLength', label: `En az ${PASSWORD_RULES.minLength} karakter`, regex: `.{${PASSWORD_RULES.minLength},}` },
    { id: 'uppercase', label: 'En az bir büyük harf (A-Z)', regex: '[A-Z]' },
    { id: 'lowercase', label: 'En az bir küçük harf (a-z)', regex: '[a-z]' },
    { id: 'number', label: 'En az bir rakam (0-9)', regex: '[0-9]' },
    { id: 'special', label: 'En az bir özel karakter (!@#$%^&*)', regex: '[!@#$%^&*()_+\\-=\\[\\]{}|;:,.<>?]' }
];

module.exports = {
    PASSWORD_RULES,
    validatePassword,
    getPasswordStrengthLabel,
    getPasswordRules
};
