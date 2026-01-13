{
    "schemes": ["https"],
    "swagger": "2.0",
    "info": {
        "description": "Broker api documentation.",
        "title": "Broker API",
        "contact": {},
        "version": "1.0"
    },
    "host": "api-dev.the-one.io",
    "basePath": "",
    "paths": {
        "/v1/auth/email": {
            "post": {
                "description": "Create user if not exists, add email \u0026 password to user if Authorization header provided; return session",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "auth"
                ],
                "summary": "auth user by email",
                "parameters": [
                    {
                        "description": "email \u0026 password",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.AuthEmailRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.SessionResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/exists": {
            "get": {
                "description": "check if user already registered",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "auth"
                ],
                "summary": "check if user already registered",
                "parameters": [
                    {
                        "type": "string",
                        "description": "email",
                        "name": "email",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/otp": {
            "post": {
                "description": "Send OTP to user`s email",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "2fa"
                ],
                "summary": "Send OTP to user`s email",
                "parameters": [
                    {
                        "enum": [
                            "email_code",
                            "authenticator_app",
                            "pin_code"
                        ],
                        "type": "string",
                        "description": "Verification type",
                        "name": "type",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "Email where to send OTP (optional)",
                        "name": "email",
                        "in": "query"
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/private/delete": {
            "delete": {
                "description": "delete user",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "auth"
                ],
                "summary": "delete user",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "description": "delete reason",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.DeleteUserRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/private/email": {
            "post": {
                "description": "Update user email",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "2fa"
                ],
                "summary": "Update user email",
                "parameters": [
                    {
                        "description": "update email data",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.UpdateEmailRequest"
                        }
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/private/logout": {
            "post": {
                "description": "remove user session",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "auth"
                ],
                "summary": "logout user",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "refresh token",
                        "name": "token",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/private/otp": {
            "post": {
                "description": "Send OTP to user`s email",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "2fa"
                ],
                "summary": "Send OTP to user`s email",
                "parameters": [
                    {
                        "enum": [
                            "email_code",
                            "authenticator_app",
                            "pin_code"
                        ],
                        "type": "string",
                        "description": "Verification type",
                        "name": "type",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "Email where to send OTP (optional)",
                        "name": "email",
                        "in": "query"
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/private/otp/verify": {
            "post": {
                "description": "Verify 2FA code",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "2fa"
                ],
                "summary": "Verify 2FA code",
                "parameters": [
                    {
                        "type": "string",
                        "description": "2FA code",
                        "name": "code",
                        "in": "query",
                        "required": true
                    },
                    {
                        "enum": [
                            "email_code",
                            "authenticator_app",
                            "pin_code"
                        ],
                        "type": "string",
                        "description": "Verification type",
                        "name": "type",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/private/referral": {
            "post": {
                "description": "Set user`s referral",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "auth"
                ],
                "summary": "Set user`s referral",
                "parameters": [
                    {
                        "type": "string",
                        "description": "referral code",
                        "name": "code",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/private/verify": {
            "delete": {
                "description": "Remove verification method",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "2fa"
                ],
                "summary": "Remove verification method",
                "parameters": [
                    {
                        "description": "verification data",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.RemoveVerificationRequest"
                        }
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/private/verify/authenticator": {
            "post": {
                "description": "Generates new url for 2FA Authenticator App",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "2fa"
                ],
                "summary": "Generates new url for 2FA Authenticator App",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/private/verify/create": {
            "post": {
                "description": "Adding new 2fa method to account",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "2fa"
                ],
                "summary": "Adding new 2fa method to account",
                "parameters": [
                    {
                        "description": "verification data",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.AddVerificationRequest"
                        }
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/private/verify/pin": {
            "delete": {
                "description": "Remove pin code using other 2FA method",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "2fa"
                ],
                "summary": "Remove pin code using other 2FA method",
                "parameters": [
                    {
                        "description": "verification data",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.RemoveVerificationRequest"
                        }
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/refresh": {
            "post": {
                "description": "Return new access and refresh tokens pair",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "auth"
                ],
                "summary": "Refresh session",
                "parameters": [
                    {
                        "type": "string",
                        "description": "refresh token",
                        "name": "token",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.SessionResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/reset-password/request": {
            "post": {
                "description": "2FA request verification on password reset",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "auth"
                ],
                "summary": "2FA request verification on password reset",
                "parameters": [
                    {
                        "type": "string",
                        "description": "user email",
                        "name": "email",
                        "in": "query",
                        "required": true
                    },
                    {
                        "enum": [
                            "email_code",
                            "authenticator_app",
                            "pin_code"
                        ],
                        "type": "string",
                        "description": "Verification type",
                        "name": "type",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.SessionResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/reset-password/verify": {
            "post": {
                "description": "2FA Verification on password reset",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "auth"
                ],
                "summary": "2FA Verification on password reset",
                "parameters": [
                    {
                        "type": "string",
                        "description": "2FA code",
                        "name": "code",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "user email",
                        "name": "email",
                        "in": "query",
                        "required": true
                    },
                    {
                        "enum": [
                            "email_code",
                            "authenticator_app",
                            "pin_code"
                        ],
                        "type": "string",
                        "description": "Verification type",
                        "name": "type",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.SessionResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/reset_password/confirm": {
            "post": {
                "description": "Reset user's password with using 2FA method",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "auth"
                ],
                "summary": "Reset user's password with using 2FA method",
                "parameters": [
                    {
                        "description": "new password",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.ResetPasswordConfirmRequest"
                        }
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.SessionResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/telegram": {
            "post": {
                "description": "Create user if not exists, attach oauth method to user if Authorization header provided; return session",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "auth"
                ],
                "summary": "auth user tg mini app",
                "parameters": [
                    {
                        "description": "telegram auth data",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.AuthTelegramRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.SessionResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/tokens": {
            "get": {
                "description": "Return access and refresh tokens pair for session id",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "auth"
                ],
                "summary": "Get Session Tokens",
                "parameters": [
                    {
                        "type": "string",
                        "description": "session id",
                        "name": "session_id",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.SessionResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/verify": {
            "post": {
                "description": "2FA Verification on login",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "2fa"
                ],
                "summary": "2FA Verification on login",
                "parameters": [
                    {
                        "type": "string",
                        "description": "2FA code",
                        "name": "code",
                        "in": "query",
                        "required": true
                    },
                    {
                        "enum": [
                            "email_code",
                            "authenticator_app",
                            "pin_code"
                        ],
                        "type": "string",
                        "description": "Verification type",
                        "name": "type",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "boolean",
                        "description": "Delete pin before login",
                        "name": "reset_pin",
                        "in": "query"
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/wallet": {
            "post": {
                "description": "Create user if not exists, attach wallet to user if Authorization header provided; return session",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "auth"
                ],
                "summary": "auth user by wallet",
                "parameters": [
                    {
                        "description": "wallet auth data",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.AuthWalletRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.SessionResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/{provider}/callback": {
            "get": {
                "description": "Create user if not exists, attach oauth method to user if Authorization header provided; redirect to tg app with session id",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "auth"
                ],
                "summary": "handle oauth callback",
                "parameters": [
                    {
                        "type": "string",
                        "description": "oauth callback code",
                        "name": "code",
                        "in": "query",
                        "required": true
                    },
                    {
                        "enum": [
                            "google",
                            "twitter",
                            "twitter2",
                            "facebook",
                            "apple"
                        ],
                        "type": "string",
                        "description": "oauth method",
                        "name": "provider",
                        "in": "path",
                        "required": true
                    }
                ],
                "responses": {
                    "302": {
                        "description": "tg app redirect",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/auth/{provider}/oauth": {
            "get": {
                "description": "get oauth redirect url",
                "tags": [
                    "auth"
                ],
                "summary": "get oauth redirect url",
                "parameters": [
                    {
                        "enum": [
                            "twitter",
                            "twitter2",
                            "facebook",
                            "apple",
                            "google"
                        ],
                        "type": "string",
                        "description": "oauth method",
                        "name": "provider",
                        "in": "path",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "oauth redirect url",
                        "schema": {
                            "$ref": "#/definitions/models.OauthResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/dex-only/route": {
            "post": {
                "description": "Get dex swap route and estimated amount",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "public"
                ],
                "summary": "Get dex swap route and estimated amount",
                "parameters": [
                    {
                        "description": "swap data",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.DexOnlyRouteRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.DexOnlyRouteResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/dex/price": {
            "get": {
                "description": "Get dex token price by address and network",
                "tags": [
                    "public"
                ],
                "summary": "Get dex token price",
                "parameters": [
                    {
                        "type": "string",
                        "description": "address",
                        "name": "address",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "network",
                        "name": "network",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "network currency id",
                        "name": "network_currency_id",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.DexTokenPrice"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/images/chart/coin/{symbol}": {
            "get": {
                "description": "Returns SVG image with DEX token chart. Slug is a token symbol",
                "consumes": [
                    "*/*"
                ],
                "produces": [
                    "image/svg+xml"
                ],
                "tags": [
                    "Images"
                ],
                "summary": "Get DEX pair chart",
                "parameters": [
                    {
                        "type": "string",
                        "description": "Token symbol with .svg extension, e.g. USDT.svg",
                        "name": "symbol",
                        "in": "path",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "Optional tag for chart styling",
                        "name": "tag",
                        "in": "query"
                    },
                    {
                        "type": "string",
                        "description": "Token slug",
                        "name": "slug",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "SVG chart",
                        "schema": {
                            "type": "file"
                        }
                    },
                    "204": {
                        "description": "No Content",
                        "schema": {
                            "$ref": "#/definitions/fiber.Map"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/fiber.Map"
                        }
                    }
                }
            }
        },
        "/v1/internal/fee": {
            "post": {
                "description": "Get fees",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "internal"
                ],
                "summary": "Get fees",
                "parameters": [
                    {
                        "description": "filter",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.FeeRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.FeeData"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/internal/hot/trade-volume/users": {
            "post": {
                "description": "Check if users are eligible for HOT campaign based on their trade volume. Provide either telegram_ids or user_ids, not both.",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "internal"
                ],
                "summary": "Check HOT campaign trade volume eligibility",
                "parameters": [
                    {
                        "description": "Request with either Telegram IDs or User IDs to check",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.CheckHotTradeVolumeRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.CheckHotTradeVolumeResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/internal/matches": {
            "get": {
                "description": "Get matches by order",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "internal"
                ],
                "summary": "Get matches by order",
                "parameters": [
                    {
                        "type": "integer",
                        "description": "order id",
                        "name": "order_id",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.MatchInfo"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/internal/orders": {
            "post": {
                "description": "Get orders list",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "internal"
                ],
                "summary": "Get orders",
                "parameters": [
                    {
                        "description": "filter",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.OrdersRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.OrderInfo"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/internal/qr-code": {
            "get": {
                "description": "Get qr code",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "internal"
                ],
                "summary": "Get qr code",
                "parameters": [
                    {
                        "type": "string",
                        "description": "qr code payload",
                        "name": "data",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "QR code image",
                        "schema": {
                            "type": "file"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/internal/referral-fee": {
            "post": {
                "description": "Get referral fees",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "internal"
                ],
                "summary": "Get referral fees",
                "parameters": [
                    {
                        "description": "filter",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.FeeRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.ReferralFeeData"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/landing-form": {
            "post": {
                "description": "Set landing form data",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "public"
                ],
                "summary": "Landing form data",
                "responses": {
                    "200": {
                        "description": "OK"
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/leaderboard": {
            "get": {
                "description": "Returns a paginated leaderboard for the specified metric and period.",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "profile"
                ],
                "summary": "Retrieve leaderboard",
                "parameters": [
                    {
                        "type": "integer",
                        "description": "User ID",
                        "name": "user_id",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "Metric identifier (e.g. 1 = points, 2 = wins, …)",
                        "name": "metric",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "Period to aggregate over (e.g. 24h, 7d, 30d, Last month)",
                        "name": "period",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "Week number (metric 2, farming-season week)",
                        "name": "week_number",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "Maximum number of entries to return",
                        "name": "limit",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "Pagination offset (zero-based)",
                        "name": "offset",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "Leaderboard data",
                        "schema": {
                            "$ref": "#/definitions/models.LeaderboardResponse"
                        }
                    },
                    "400": {
                        "description": "Bad request (missing/invalid params)",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/market-depth/compare": {
            "get": {
                "description": "Calculates compare using whole order book",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "route"
                ],
                "summary": "Calculates compare using whole order book",
                "parameters": [
                    {
                        "type": "string",
                        "description": "destination token",
                        "name": "destToken",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "amount",
                        "name": "amount",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "Trading pair ID",
                        "name": "pair_id",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "Trade direction (buy/sell)",
                        "name": "direction",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.CompareResponse"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/market-depth/{pair_id}/{direction}": {
            "get": {
                "description": "Get market depth information for a specific trading pair, direction",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "route"
                ],
                "summary": "Get market depth for a trading pair",
                "parameters": [
                    {
                        "type": "string",
                        "description": "Trading pair ID",
                        "name": "pair_id",
                        "in": "path",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "Trade direction (buy/sell)",
                        "name": "direction",
                        "in": "path",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/model.OrderBookEntry"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/networks/{token}": {
            "get": {
                "description": "Get available networks by token for deposit/withdraw",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "public"
                ],
                "summary": "Get available networks by token",
                "parameters": [
                    {
                        "enum": [
                            "deposit",
                            "withdraw"
                        ],
                        "type": "string",
                        "description": "either deposit or withdraw",
                        "name": "direction",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "token",
                        "name": "token",
                        "in": "path",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.NetworkByToken"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/ppc/hash": {
            "get": {
                "description": "Get ppc data for tg app with hash",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "ppc"
                ],
                "summary": "handle get ppc data by hash request",
                "parameters": [
                    {
                        "type": "string",
                        "description": "hash data",
                        "name": "hash",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "ppc data",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            },
            "post": {
                "description": "Set ppc data for tg app with uniq id",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "ppc"
                ],
                "summary": "handle set data request",
                "parameters": [
                    {
                        "type": "string",
                        "name": "data",
                        "in": "formData"
                    }
                ],
                "responses": {
                    "200": {
                        "description": "ppc data hash",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/ppc/hash/permanent": {
            "post": {
                "description": "Set ppc data for tg app with uniq id",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "ppc"
                ],
                "summary": "handle set data request",
                "parameters": [
                    {
                        "type": "string",
                        "name": "data",
                        "in": "formData"
                    }
                ],
                "responses": {
                    "200": {
                        "description": "ppc data hash",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/ppc/key": {
            "get": {
                "description": "Get ppc data for tg app with tg id",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "ppc"
                ],
                "summary": "handle get ppc data by tg id request",
                "parameters": [
                    {
                        "type": "string",
                        "description": "tg id",
                        "name": "tgID",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "ppc data",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            },
            "post": {
                "description": "Set hash data for tg app with uniq id",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "ppc"
                ],
                "summary": "handle set hash request",
                "parameters": [
                    {
                        "type": "string",
                        "description": "tg id",
                        "name": "tgID",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "hash data",
                        "name": "hash",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK"
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/price-change/{token}": {
            "get": {
                "description": "Get token price chart",
                "tags": [
                    "public"
                ],
                "summary": "Get token price chart",
                "parameters": [
                    {
                        "type": "string",
                        "description": "token",
                        "name": "token",
                        "in": "path",
                        "required": true
                    },
                    {
                        "enum": [
                            "1h",
                            "6h",
                            "12h",
                            "24h",
                            "1w",
                            "1m",
                            "3m",
                            "1y"
                        ],
                        "type": "string",
                        "description": "requested period",
                        "name": "period",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.AssetChartPrice"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/price/{token}": {
            "get": {
                "description": "Get token price \u0026 hour price change",
                "tags": [
                    "public"
                ],
                "summary": "Get token price",
                "parameters": [
                    {
                        "type": "string",
                        "description": "token",
                        "name": "token",
                        "in": "path",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.TokenPrice"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/asset/chart/{token}": {
            "get": {
                "description": "Get user token chart \u0026 pnl",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "history"
                ],
                "summary": "Get user token chart \u0026 pnl",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "enum": [
                            "1h",
                            "24h",
                            "1w",
                            "1m",
                            "3m",
                            "1y"
                        ],
                        "type": "string",
                        "description": "requested period",
                        "name": "period",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "token",
                        "name": "token",
                        "in": "path",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.UserAssetChart"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/asset/summary": {
            "get": {
                "description": "Get user asset summary",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "history"
                ],
                "summary": "Get user asset summary",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "id of token",
                        "name": "token_id",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "id of network token",
                        "name": "network_token_id",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.UserAssetSummary"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/balance/chart": {
            "get": {
                "description": "Get user total balance chart",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "history"
                ],
                "summary": "Get user total balance chart",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "enum": [
                            "1h",
                            "24h",
                            "1w",
                            "1m",
                            "3m",
                            "1y"
                        ],
                        "type": "string",
                        "description": "requested period",
                        "name": "period",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.ChartEntry"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/balances": {
            "get": {
                "description": "Get user balances",
                "tags": [
                    "balances"
                ],
                "summary": "Get user balances",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "enum": [
                            "1h",
                            "24h",
                            "1w",
                            "1m",
                            "3m",
                            "1y"
                        ],
                        "type": "string",
                        "description": "pnl calculation period",
                        "name": "period",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.BalanceResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/claim": {
            "post": {
                "description": "Claim user rewards",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "balances"
                ],
                "summary": "Claim user rewards",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.Transaction"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/deposit-by-card": {
            "post": {
                "description": "Save deposit by card request",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "balances"
                ],
                "summary": "Deposit by card",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpaste_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "description": "deposit request",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.DepositByCard"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "deposit accepted"
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/double-points": {
            "get": {
                "description": "Retrieves the Unix timestamp from which the 24-hour double-points period starts for the authenticated user.",
                "tags": [
                    "profile"
                ],
                "summary": "Get double points start timestamp",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cyour_token_here\u003e",
                        "description": "Access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "Unix timestamp",
                        "schema": {
                            "type": "integer"
                        }
                    },
                    "400": {
                        "description": "error retrieving timestamp",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "unauthorized",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            },
            "post": {
                "description": "Enables a 24-hour period during which the user earns double points, starting from the given Unix timestamp.",
                "tags": [
                    "profile"
                ],
                "summary": "Enable double points",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cyour_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "description": "Unix timestamp payload",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.SetDoublePointsRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "true — successfully enabled",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "invalid request payload",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "unauthorized",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/private/leaderboard": {
            "get": {
                "description": "Returns a paginated leaderboard for the specified metric and period.",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "profile"
                ],
                "summary": "Retrieve leaderboard",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cyour_token_here\u003e",
                        "description": "Access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "Metric identifier (e.g. 1 = points, 2 = wins, …)",
                        "name": "metric",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "Period to aggregate over (e.g. 24h, 7d, 30d, Last month)",
                        "name": "period",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "Week number (metric 2, farming-season week)",
                        "name": "week_number",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "Maximum number of entries to return",
                        "name": "limit",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "Pagination offset (zero-based)",
                        "name": "offset",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "Leaderboard data",
                        "schema": {
                            "$ref": "#/definitions/models.LeaderboardResponse"
                        }
                    },
                    "400": {
                        "description": "Bad request (missing/invalid params)",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "Unauthorized (invalid token)",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/private/leaderboard/titles": {
            "get": {
                "description": "Returns the set of titles.",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "profile"
                ],
                "summary": "List leaderboard titles",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cyour_token_here\u003e",
                        "description": "Access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.LeaderboardTitlesResponse"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/private/market/add-token": {
            "post": {
                "description": "Add token new request",
                "tags": [
                    "market"
                ],
                "summary": "Add token new request",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "token request",
                        "name": "token",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/match/{match_id}": {
            "get": {
                "description": "Get match by id",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "private"
                ],
                "summary": "Get match by id",
                "parameters": [
                    {
                        "type": "integer",
                        "description": "match id",
                        "name": "match_id",
                        "in": "path",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.Trade"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/matches/{order_id}": {
            "get": {
                "description": "Get matches by order id",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "private"
                ],
                "summary": "Get matches by order id",
                "parameters": [
                    {
                        "type": "integer",
                        "description": "order id",
                        "name": "order_id",
                        "in": "path",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.Trade"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/points": {
            "get": {
                "description": "Retrieve the breakdown of points earned by the authenticated user (quest, referral, volume, savings).",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "profile"
                ],
                "summary": "Get user points",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cyour_token_here\u003e",
                        "description": "Access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.UserPoints"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/private/price-change/": {
            "get": {
                "security": [
                    {
                        "BearerAuth": []
                    }
                ],
                "description": "Get token price private",
                "tags": [
                    "balances"
                ],
                "summary": "Get token price chart private",
                "parameters": [
                    {
                        "type": "string",
                        "description": "token",
                        "name": "token",
                        "in": "query"
                    },
                    {
                        "type": "integer",
                        "description": "network currency id",
                        "name": "network_currency_id",
                        "in": "query"
                    },
                    {
                        "enum": [
                            "1h",
                            "6h",
                            "12h",
                            "24h",
                            "1w",
                            "1m",
                            "3m",
                            "1y"
                        ],
                        "type": "string",
                        "description": "requested period",
                        "name": "period",
                        "in": "query"
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.PrivateAssetChartPrice"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/price-change/{token}": {
            "get": {
                "security": [
                    {
                        "BearerAuth": []
                    }
                ],
                "description": "Get token price private",
                "tags": [
                    "balances"
                ],
                "summary": "Get token price chart private",
                "parameters": [
                    {
                        "type": "string",
                        "description": "token",
                        "name": "token",
                        "in": "path"
                    },
                    {
                        "type": "string",
                        "description": "token",
                        "name": "token",
                        "in": "query"
                    },
                    {
                        "type": "integer",
                        "description": "network currency id",
                        "name": "network_currency_id",
                        "in": "query"
                    },
                    {
                        "enum": [
                            "1h",
                            "6h",
                            "12h",
                            "24h",
                            "1w",
                            "1m",
                            "3m",
                            "1y"
                        ],
                        "type": "string",
                        "description": "requested period",
                        "name": "period",
                        "in": "query"
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.PrivateAssetChartPrice"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/profile": {
            "get": {
                "description": "Get user profile (return mocked data)",
                "tags": [
                    "profile"
                ],
                "summary": "Get user profile",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.Profile"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            },
            "post": {
                "description": "Update user profile",
                "tags": [
                    "profile"
                ],
                "summary": "Update user profile",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "string",
                        "name": "avatar_image",
                        "in": "formData"
                    },
                    {
                        "type": "string",
                        "name": "background_image",
                        "in": "formData"
                    },
                    {
                        "type": "string",
                        "name": "current_avatar_image",
                        "in": "formData"
                    },
                    {
                        "type": "string",
                        "name": "current_background_image",
                        "in": "formData"
                    },
                    {
                        "type": "string",
                        "name": "email",
                        "in": "formData"
                    },
                    {
                        "type": "string",
                        "name": "name",
                        "in": "formData"
                    },
                    {
                        "type": "string",
                        "name": "telegram_profile",
                        "in": "formData"
                    },
                    {
                        "type": "string",
                        "name": "twitter_profile",
                        "in": "formData"
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.Profile"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/profile-banners": {
            "get": {
                "description": "Returns all profile banners.",
                "tags": [
                    "profile"
                ],
                "summary": "List profile banners",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cyour_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "type": "array",
                                "items": {
                                    "$ref": "#/definitions/models.ProfileBanner"
                                }
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            },
            "post": {
                "consumes": [
                    "multipart/form-data"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "profile"
                ],
                "summary": "Create profile banner",
                "parameters": [
                    {
                        "type": "string",
                        "description": "Bearer \u003ctoken\u003e",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "banner name",
                        "name": "name",
                        "in": "formData",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "banner description",
                        "name": "description",
                        "in": "formData",
                        "required": true
                    },
                    {
                        "type": "file",
                        "description": "jpg / png ≤2 MB",
                        "name": "image",
                        "in": "formData",
                        "required": true
                    }
                ],
                "responses": {
                    "201": {
                        "description": "Created",
                        "schema": {
                            "type": "boolean"
                        }
                    }
                }
            }
        },
        "/v1/private/profile-banners/{id}": {
            "put": {
                "description": "Updates name/description and (optionally) image by id.",
                "consumes": [
                    "multipart/form-data"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "profile"
                ],
                "summary": "Update profile banner",
                "parameters": [
                    {
                        "type": "string",
                        "description": "Bearer \u003ctoken\u003e",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "banner id",
                        "name": "id",
                        "in": "path",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "banner name",
                        "name": "name",
                        "in": "formData"
                    },
                    {
                        "type": "string",
                        "description": "banner description",
                        "name": "description",
                        "in": "formData"
                    },
                    {
                        "type": "file",
                        "description": "jpg / png ≤2 MB",
                        "name": "image",
                        "in": "formData"
                    }
                ],
                "responses": {
                    "200": {
                        "description": "true — updated",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            },
            "delete": {
                "description": "Deletes banner by id.",
                "tags": [
                    "profile"
                ],
                "summary": "Delete profile banner",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cyour_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "banner id",
                        "name": "id",
                        "in": "path",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "true — deleted",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/private/profile/referral_code": {
            "get": {
                "description": "Get user referral code",
                "tags": [
                    "profile"
                ],
                "summary": "Get user referral code",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.User"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/profile/set_email": {
            "post": {
                "description": "Set user email",
                "tags": [
                    "profile"
                ],
                "summary": "Set user email",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "description": "update profile data",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.UpdateProfileRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/profit": {
            "get": {
                "description": "Get user profile profit",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "public"
                ],
                "summary": "Get user profile profit",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "enum": [
                            "1h",
                            "24h",
                            "1w",
                            "1m",
                            "3m",
                            "1y"
                        ],
                        "type": "string",
                        "description": "requested period",
                        "name": "period",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.UserProfileChart"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/quest/approve/x": {
            "post": {
                "description": "Approves X channel subscription quest.",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "profile"
                ],
                "summary": "Approve X quest",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cyour_token_here\u003e",
                        "description": "Access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "true if the quest completed",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/private/quest/channel": {
            "post": {
                "description": "Check channel subscription and approve quest if user subscribed.",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "profile"
                ],
                "summary": "Check channel subscription",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cyour_token_here\u003e",
                        "description": "Access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "users telegram id",
                        "name": "telegram_id",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "true if the quest completed",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/private/quest/claim": {
            "post": {
                "description": "Claim the reward points for a completed quest.",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "profile"
                ],
                "summary": "Claim quest reward",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cyour_token_here\u003e",
                        "description": "Access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "Quest ID to claim",
                        "name": "quest_id",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "true if the reward was claimed",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/private/quests": {
            "get": {
                "description": "Retrieve the list of all quests along with their status for the authenticated user.",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "profile"
                ],
                "summary": "Get quests",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cyour_token_here\u003e",
                        "description": "Access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.GetQuestsResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/private/redeem-voucher": {
            "post": {
                "description": "Redeem voucher",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "voucher"
                ],
                "summary": "Redeem voucher",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "voucher code",
                        "name": "code",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK"
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/referees": {
            "post": {
                "description": "Get user referees",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "balances"
                ],
                "summary": "Get user referees",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "description": "filter",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.RefereesRequestV1"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.RefereesResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/referral/stat": {
            "get": {
                "description": "Get user referral info",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "balances"
                ],
                "summary": "Get user referral info",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.ReferralStatsResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/saved": {
            "get": {
                "description": "Returns how much user saved today and all time with The One",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "balances"
                ],
                "summary": "Get user's saved USD amount",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.UserSavings"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/screenshot": {
            "post": {
                "description": "Receives an uploaded image and sends it to a Telegram bot",
                "consumes": [
                    "multipart/form-data"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "telegram"
                ],
                "summary": "Upload and send a screenshot to Telegram",
                "parameters": [
                    {
                        "type": "file",
                        "description": "Screenshot file",
                        "name": "screenshot",
                        "in": "formData",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "Telegram chat ID",
                        "name": "chat_id",
                        "in": "formData",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "screenshot test",
                        "name": "msg",
                        "in": "formData",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "object",
                            "additionalProperties": {
                                "type": "string"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "object",
                            "additionalProperties": {
                                "type": "string"
                            }
                        }
                    },
                    "500": {
                        "description": "Internal Server Error",
                        "schema": {
                            "type": "object",
                            "additionalProperties": {
                                "type": "string"
                            }
                        }
                    }
                }
            }
        },
        "/v1/private/swap": {
            "post": {
                "description": "Swap tokens",
                "tags": [
                    "balances"
                ],
                "summary": "Swap tokens",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "description": "swap request",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.SwapRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "swap id",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/swap/dex-only": {
            "post": {
                "description": "Swap dex-only tokens",
                "tags": [
                    "balances"
                ],
                "summary": "Swap dex-only tokens",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "description": "dex-only swap request",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.DexOnlySwapRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "dex-only swap id",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/swap_multi": {
            "post": {
                "description": "Swaps tokens",
                "tags": [
                    "balances"
                ],
                "summary": "Swaps tokens",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "description": "swaps request",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.SwapRequest"
                            }
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "swap id",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/swap_multi/retry/{orderId}": {
            "post": {
                "description": "Retry multiswap from failed order",
                "tags": [
                    "balances"
                ],
                "summary": "Retry multiswap from failed order",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "failed order od",
                        "name": "orderId",
                        "in": "path",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "new order id",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/trading-power": {
            "get": {
                "description": "Get user trading power",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "balances"
                ],
                "summary": "Get user trading power",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.TradingPower"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/transaction/status": {
            "get": {
                "description": "et transaction status \u0026 tx hash (if present) by id",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "history"
                ],
                "summary": "Get transaction status by id",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "transaction id",
                        "name": "id",
                        "in": "query",
                        "required": true
                    },
                    {
                        "enum": [
                            "deposit",
                            "withdraw",
                            "swap"
                        ],
                        "type": "string",
                        "description": "transaction type",
                        "name": "type",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.TransactionStatusResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/transactions": {
            "get": {
                "description": "Get transaction history",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "history"
                ],
                "summary": "Get transaction history",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "from timestamp",
                        "name": "last_timestamp",
                        "in": "query"
                    },
                    {
                        "type": "integer",
                        "description": "to timestamp",
                        "name": "to_timestamp",
                        "in": "query"
                    },
                    {
                        "type": "integer",
                        "description": "limit of transactions returned. Default values is 20",
                        "name": "limit",
                        "in": "query"
                    },
                    {
                        "type": "integer",
                        "description": "offset of transactions returned",
                        "name": "offset",
                        "in": "query"
                    },
                    {
                        "type": "string",
                        "description": "token used in transactions",
                        "name": "token",
                        "in": "query"
                    },
                    {
                        "type": "string",
                        "description": "search line for token name, symbol and tx hash",
                        "name": "search",
                        "in": "query"
                    },
                    {
                        "type": "array",
                        "items": {
                            "enum": [
                                1,
                                2,
                                3,
                                4,
                                5,
                                6,
                                7,
                                8,
                                9,
                                10,
                                12
                            ],
                            "type": "integer"
                        },
                        "collectionFormat": "csv",
                        "description": "operation statuses",
                        "name": "operation_statuses",
                        "in": "query"
                    },
                    {
                        "type": "array",
                        "items": {
                            "enum": [
                                1,
                                2,
                                3,
                                4
                            ],
                            "type": "integer"
                        },
                        "collectionFormat": "csv",
                        "description": "operation types",
                        "name": "operation_types",
                        "in": "query"
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.TransactionsResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/transactions/{id}": {
            "get": {
                "description": "Get transaction history",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "history"
                ],
                "summary": "Get transaction history",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "integer",
                        "description": "id transactions",
                        "name": "id",
                        "in": "path"
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.Transaction"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/vip-info": {
            "get": {
                "description": "Retrieve the user's VIP level, current volume, next level threshold, and fee savings percentage",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "profile"
                ],
                "summary": "Get VIP info",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cyour_token_here\u003e",
                        "description": "Access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.VipInfo"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/private/wallet": {
            "get": {
                "description": "create if not exists, return user custody wallet",
                "tags": [
                    "balances"
                ],
                "summary": "get user custody wallet",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "network",
                        "name": "network",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.WalletResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/watchlist/tokens": {
            "get": {
                "security": [
                    {
                        "BearerAuth": []
                    }
                ],
                "description": "There are tokens in watchlist",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "watchlist"
                ],
                "summary": "Returns watchlist tokens",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.GetWatchlistTokensResp"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            },
            "post": {
                "security": [
                    {
                        "BearerAuth": []
                    }
                ],
                "description": "Add at the end and returns watchlist tokens",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "watchlist"
                ],
                "summary": "Add at the end and returns watchlist tokens",
                "parameters": [
                    {
                        "description": "Tokens of tokens",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.AddWatchlistTokensReq"
                        }
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            },
            "delete": {
                "security": [
                    {
                        "BearerAuth": []
                    }
                ],
                "description": "Delete watchlist tokens by token ids",
                "tags": [
                    "watchlist"
                ],
                "summary": "Delete watchlist tokens by token ids",
                "parameters": [
                    {
                        "description": "Tokens of tokens",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.DeleteWatchlistTokensReq"
                        }
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            },
            "patch": {
                "security": [
                    {
                        "BearerAuth": []
                    }
                ],
                "description": "Update tokens position and delete tokens from watchlist",
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "watchlist"
                ],
                "summary": "Update tokens position and delete tokens from watchlist",
                "parameters": [
                    {
                        "description": "Tokens of tokens",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.UpdateWatchlistTokensReq"
                        }
                    },
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.GetWatchlistTokensResp"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    },
                    "401": {
                        "description": "Unauthorized",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/welcome": {
            "post": {
                "description": "Set user message to telegram",
                "tags": [
                    "profile"
                ],
                "summary": "Set user welcome message",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "description": "message data",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.WelcomeRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "boolean"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/private/withdraw": {
            "post": {
                "description": "Withdraw funds from a wallet",
                "tags": [
                    "balances"
                ],
                "summary": "Withdraw funds from a wallet",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "description": "withdraw request",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.WithdrawRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "withdraw id",
                        "schema": {
                            "type": "string"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/referral/user-info": {
            "get": {
                "description": "Get user info by referral code",
                "tags": [
                    "profile"
                ],
                "summary": "Get user info by referral code",
                "parameters": [
                    {
                        "type": "string",
                        "description": "referral code",
                        "name": "code",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.User"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/route": {
            "get": {
                "description": "Get route for swapping source token to dest token",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "route"
                ],
                "summary": "Get route for swapping source token to dest token",
                "parameters": [
                    {
                        "type": "string",
                        "description": "source token",
                        "name": "sourceToken",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "destination token",
                        "name": "destToken",
                        "in": "query",
                        "required": true
                    },
                    {
                        "type": "string",
                        "description": "amount",
                        "name": "amount",
                        "in": "query"
                    },
                    {
                        "type": "boolean",
                        "description": "whether user has enough balance",
                        "name": "real_balance",
                        "in": "query"
                    },
                    {
                        "type": "boolean",
                        "description": "set true to build route via direct pair",
                        "name": "force_direct",
                        "in": "query"
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.RouteResponse"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/stats/total-count": {
            "get": {
                "description": "Retrieve the total count for a specified metric. Supported metrics: transactions, tokens.",
                "consumes": [
                    "application/json"
                ],
                "produces": [
                    "application/json"
                ],
                "tags": [
                    "profile"
                ],
                "summary": "Get total count for a metric",
                "parameters": [
                    {
                        "type": "integer",
                        "description": "User ID (optional)",
                        "name": "user_id",
                        "in": "query"
                    },
                    {
                        "type": "string",
                        "description": "Metric identifier (e.g. transactions, tokens)",
                        "name": "metric",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "Total count",
                        "schema": {
                            "type": "integer"
                        }
                    },
                    "400": {
                        "description": "Bad request (missing/invalid metric)",
                        "schema": {
                            "$ref": "#/definitions/models.HTTPError"
                        }
                    }
                }
            }
        },
        "/v1/swap/tokens": {
            "get": {
                "description": "Get available tokens for swap",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "public"
                ],
                "summary": "Get available tokens for swap",
                "parameters": [
                    {
                        "type": "string",
                        "description": "optional token to search for in pairs",
                        "name": "token",
                        "in": "query"
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.SwapTokenInfo"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/system-rates": {
            "get": {
                "description": "Get rates for supported currencies",
                "tags": [
                    "public"
                ],
                "summary": "Get rates",
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "object",
                            "additionalProperties": {
                                "$ref": "#/definitions/models.PriceInfo"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/tokens": {
            "get": {
                "description": "Get tokens list for deposit/withdraw",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "public"
                ],
                "summary": "Get tokens list",
                "parameters": [
                    {
                        "enum": [
                            "deposit",
                            "withdraw"
                        ],
                        "type": "string",
                        "description": "either deposit or withdraw",
                        "name": "direction",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.Token"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/tokens/:currency_id": {
            "get": {
                "description": "Get token by id",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "public"
                ],
                "summary": "Get token by id",
                "parameters": [
                    {
                        "type": "integer",
                        "description": "currency id",
                        "name": "direction",
                        "in": "query",
                        "required": true
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.PricedToken"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/tokens/import": {
            "post": {
                "description": "Import a token using the TokenImportRequest payload",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "public"
                ],
                "summary": "Import tokens",
                "parameters": [
                    {
                        "description": "token import request",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.TokenImportRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK"
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v1/tokens/search": {
            "post": {
                "description": "Tokens search by name,symbol,address or pair address",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "public"
                ],
                "summary": "Tokens search",
                "parameters": [
                    {
                        "description": "search params",
                        "name": "token",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.TokensSearchRequest"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.TokensSearchResponse"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v2/private/referees": {
            "post": {
                "description": "Get user referees",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "balances"
                ],
                "summary": "Get user referees",
                "parameters": [
                    {
                        "type": "string",
                        "default": "Bearer \u003cpast_access_token_here\u003e",
                        "description": "access token",
                        "name": "Authorization",
                        "in": "header",
                        "required": true
                    },
                    {
                        "description": "filter",
                        "name": "payload",
                        "in": "body",
                        "required": true,
                        "schema": {
                            "$ref": "#/definitions/models.RefereesRequestV2"
                        }
                    }
                ],
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "$ref": "#/definitions/models.RefereesResponse"
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        },
        "/v2/swap/tokens": {
            "get": {
                "description": "Get available tokens for swap",
                "consumes": [
                    "application/json"
                ],
                "tags": [
                    "public"
                ],
                "summary": "Get available tokens for swap",
                "responses": {
                    "200": {
                        "description": "OK",
                        "schema": {
                            "type": "array",
                            "items": {
                                "$ref": "#/definitions/models.SwapTokenResponse"
                            }
                        }
                    },
                    "400": {
                        "description": "Bad Request",
                        "schema": {
                            "type": "string"
                        }
                    }
                }
            }
        }
    },
    "definitions": {
        "fiber.Map": {
            "type": "object",
            "additionalProperties": true
        },
        "model.LiquiditySource": {
            "type": "integer",
            "enum": [
                0,
                1,
                2,
                3,
                5,
                6,
                7,
                8,
                9,
                10,
                11,
                12
            ],
            "x-enum-varnames": [
                "LiquiditySource_UNDEFINED_LIQUIDITY_SOURCE",
                "LiquiditySource_UNISWAP_V2",
                "LiquiditySource_UNISWAP_V3",
                "LiquiditySource_UNISWAP_V4",
                "LiquiditySource_BINANCE",
                "LiquiditySource_BYBIT",
                "LiquiditySource_GATE",
                "LiquiditySource_MEXC",
                "LiquiditySource_PANCAKESWAP_V2",
                "LiquiditySource_PANCAKESWAP_V3",
                "LiquiditySource_TRON",
                "LiquiditySource_JUPITER"
            ]
        },
        "model.LiquidityType": {
            "type": "integer",
            "enum": [
                0,
                1,
                2,
                4,
                5,
                6,
                7,
                8,
                9,
                10,
                11,
                12,
                13,
                14,
                15
            ],
            "x-enum-varnames": [
                "LiquidityType_UNDEFINED_LIQUIDITY_TYPE",
                "LiquidityType_CEX",
                "LiquidityType_DEX",
                "LiquidityType_USER",
                "LiquidityType_CUSTOM",
                "LiquidityType_DEX_BSC",
                "LiquidityType_DEX_ETH",
                "LiquidityType_DEX_POLYGON",
                "LiquidityType_DEX_BSC_TESTNET",
                "LiquidityType_DEX_ETH_TESTNET",
                "LiquidityType_DEX_POLYGON_TESTNET",
                "LiquidityType_DEX_TRON",
                "LiquidityType_DEX_TRON_TESTNET",
                "LiquidityType_DEX_SOLANA",
                "LiquidityType_DEX_SOLANA_TESTNET"
            ]
        },
        "model.OrderBookEntry": {
            "type": "object",
            "properties": {
                "GasAmount": {
                    "type": "string"
                },
                "diff": {
                    "type": "string"
                },
                "liquidity_source": {
                    "$ref": "#/definitions/model.LiquiditySource"
                },
                "liquidity_type": {
                    "$ref": "#/definitions/model.LiquidityType"
                },
                "price": {
                    "type": "string"
                },
                "value": {
                    "type": "string"
                }
            }
        },
        "model.TokenType": {
            "type": "integer",
            "enum": [
                0,
                1,
                2,
                3,
                4
            ],
            "x-enum-varnames": [
                "TokenType_UNDEFINED_TOKEN",
                "TokenType_FULL_TOKEN",
                "TokenType_TEMP_AUTH",
                "TokenType_RESET_PASSWORD_TOKEN",
                "TokenType_TEMP_RESET_PASSWORD_TOKEN"
            ]
        },
        "models.AddVerificationRequest": {
            "type": "object",
            "properties": {
                "code": {
                    "description": "otp code for email",
                    "type": "string"
                },
                "data": {
                    "description": "Email or pin code",
                    "type": "string"
                },
                "type": {
                    "description": "email_code|authenticator_app|pin_code",
                    "type": "string"
                }
            }
        },
        "models.AddWatchlistTokensReq": {
            "type": "object",
            "properties": {
                "network_token_ids": {
                    "type": "array",
                    "items": {
                        "type": "integer"
                    }
                },
                "token_ids": {
                    "type": "array",
                    "items": {
                        "type": "integer"
                    }
                }
            }
        },
        "models.AssetChartEntry": {
            "type": "object",
            "properties": {
                "timestamp": {
                    "type": "integer"
                },
                "token_value": {
                    "type": "string"
                },
                "value": {
                    "description": "value usd",
                    "type": "string"
                }
            }
        },
        "models.AssetChartPrice": {
            "type": "object",
            "properties": {
                "chard_data": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.ChartEntry"
                    }
                },
                "price_change": {
                    "type": "string"
                },
                "price_change_percent": {
                    "type": "string"
                }
            }
        },
        "models.AuthEmailRequest": {
            "type": "object",
            "properties": {
                "email": {
                    "type": "string"
                },
                "password": {
                    "type": "string"
                }
            }
        },
        "models.AuthTelegramRequest": {
            "type": "object",
            "properties": {
                "data": {
                    "type": "string"
                },
                "type": {
                    "type": "string"
                }
            }
        },
        "models.AuthWalletRequest": {
            "type": "object",
            "properties": {
                "payload": {
                    "$ref": "#/definitions/models.WalletPayload"
                },
                "signature": {
                    "type": "string"
                }
            }
        },
        "models.BalanceEntry": {
            "type": "object",
            "properties": {
                "balance": {
                    "type": "string"
                },
                "balance_usd": {
                    "type": "string"
                },
                "pnl_percent": {
                    "type": "string"
                },
                "pnl_usd": {
                    "type": "string"
                },
                "reserved_balance": {
                    "type": "string"
                },
                "reserved_balance_usd": {
                    "type": "string"
                }
            }
        },
        "models.BalanceResponse": {
            "type": "object",
            "properties": {
                "balances": {
                    "type": "object",
                    "additionalProperties": {
                        "$ref": "#/definitions/models.CurrencyBalance"
                    }
                },
                "pnl_percent": {
                    "type": "string"
                },
                "pnl_usd": {
                    "type": "string"
                },
                "total_balance_usd": {
                    "type": "string"
                },
                "total_reserved_balance_usd": {
                    "type": "string"
                }
            }
        },
        "models.ChartEntry": {
            "type": "object",
            "properties": {
                "info": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.ChartEntryInfo"
                    }
                },
                "timestamp": {
                    "type": "integer"
                },
                "value": {
                    "type": "string"
                },
                "value_change": {
                    "type": "string"
                },
                "value_change_percent": {
                    "type": "string"
                }
            }
        },
        "models.ChartEntryInfo": {
            "type": "object",
            "properties": {
                "amount": {
                    "type": "string"
                },
                "timestamp": {
                    "type": "integer"
                },
                "type": {
                    "type": "string"
                }
            }
        },
        "models.CheckHotTradeVolumeRequest": {
            "type": "object",
            "properties": {
                "telegram_ids": {
                    "type": "array",
                    "items": {
                        "type": "integer"
                    }
                },
                "user_ids": {
                    "type": "array",
                    "items": {
                        "type": "integer"
                    }
                }
            }
        },
        "models.CheckHotTradeVolumeResponse": {
            "type": "object",
            "properties": {
                "users": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.HOTUser"
                    }
                }
            }
        },
        "models.CompareInfo": {
            "type": "object",
            "properties": {
                "expected_price": {
                    "type": "string"
                },
                "liquidity_source": {
                    "type": "integer"
                },
                "profit_percent": {
                    "type": "number"
                },
                "profit_value": {
                    "type": "string"
                },
                "profit_value_usd": {
                    "type": "string"
                }
            }
        },
        "models.CompareResponse": {
            "type": "object",
            "properties": {
                "compare": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.CompareInfo"
                    }
                },
                "dest_amount": {
                    "type": "string"
                }
            }
        },
        "models.CurrencyBalance": {
            "type": "object",
            "properties": {
                "address": {
                    "type": "string"
                },
                "currency_change_24h": {
                    "type": "string"
                },
                "currency_id": {
                    "type": "integer"
                },
                "currency_name": {
                    "type": "string"
                },
                "currency_price_usd": {
                    "type": "string"
                },
                "currency_slug": {
                    "type": "string"
                },
                "currency_symbol": {
                    "type": "string"
                },
                "dex_only": {
                    "type": "boolean"
                },
                "imported": {
                    "type": "boolean"
                },
                "is_watchlisted": {
                    "type": "boolean"
                },
                "network": {
                    "type": "string"
                },
                "network_currency_id": {
                    "type": "integer"
                },
                "precision": {
                    "type": "integer"
                },
                "rank": {
                    "type": "integer"
                },
                "total_balance": {
                    "$ref": "#/definitions/models.BalanceEntry"
                }
            }
        },
        "models.DeleteUserRequest": {
            "type": "object",
            "properties": {
                "reason": {
                    "type": "string"
                }
            }
        },
        "models.DeleteWatchlistTokensReq": {
            "type": "object",
            "properties": {
                "network_token_ids": {
                    "type": "array",
                    "items": {
                        "type": "integer"
                    }
                },
                "token_ids": {
                    "type": "array",
                    "items": {
                        "type": "integer"
                    }
                }
            }
        },
        "models.DepositByCard": {
            "type": "object",
            "properties": {
                "amount": {
                    "type": "string"
                },
                "created_at": {
                    "type": "integer"
                },
                "id": {
                    "type": "integer"
                },
                "user_id": {
                    "type": "integer"
                }
            }
        },
        "models.DexOnlyRouteRequest": {
            "type": "object",
            "properties": {
                "dest_network_token_id": {
                    "type": "integer"
                },
                "slippage": {
                    "type": "string"
                },
                "source_amount": {
                    "type": "string"
                },
                "source_network_token_id": {
                    "type": "integer"
                }
            }
        },
        "models.DexOnlyRouteResponse": {
            "type": "object",
            "properties": {
                "estimated_dest_value": {
                    "type": "string"
                },
                "network": {
                    "type": "string"
                },
                "network_fee_usd": {
                    "type": "string"
                },
                "network_pair_id": {
                    "type": "integer"
                },
                "pair_address": {
                    "type": "string"
                },
                "provider": {
                    "$ref": "#/definitions/model.LiquidityType"
                },
                "provider_fee_usd": {
                    "type": "string"
                },
                "side": {
                    "type": "string"
                }
            }
        },
        "models.DexOnlySwapRequest": {
            "type": "object",
            "required": [
                "amount_a",
                "amount_b",
                "network_token_a_id",
                "network_token_b_id",
                "slippage"
            ],
            "properties": {
                "amount_a": {
                    "type": "string"
                },
                "amount_b": {
                    "type": "string"
                },
                "network_token_a_id": {
                    "type": "integer"
                },
                "network_token_b_id": {
                    "type": "integer"
                },
                "slippage": {
                    "type": "string"
                }
            }
        },
        "models.DexTokenPrice": {
            "type": "object",
            "properties": {
                "price_usd": {
                    "type": "string"
                }
            }
        },
        "models.FeeData": {
            "type": "object",
            "properties": {
                "currency": {
                    "type": "string"
                },
                "date": {
                    "description": "Unix timestamp",
                    "type": "integer"
                },
                "fee_amount": {
                    "type": "string"
                },
                "fee_usd_value": {
                    "type": "string"
                },
                "operation_id": {
                    "type": "integer"
                },
                "operation_type": {
                    "type": "string"
                },
                "referral_fee_amount": {
                    "type": "string"
                },
                "referral_fee_usd_value": {
                    "type": "string"
                },
                "user_id": {
                    "type": "integer"
                }
            }
        },
        "models.FeeRequest": {
            "type": "object",
            "properties": {
                "date_from": {
                    "description": "Unix timestamp",
                    "type": "integer"
                },
                "date_to": {
                    "description": "Unix timestamp",
                    "type": "integer"
                },
                "referee_id": {
                    "type": "integer"
                },
                "referrer_id": {
                    "type": "integer"
                },
                "tokens": {
                    "type": "array",
                    "items": {
                        "type": "string"
                    }
                },
                "user_id": {
                    "type": "integer"
                }
            }
        },
        "models.GetQuestsResponse": {
            "type": "object",
            "properties": {
                "active_count": {
                    "type": "integer"
                },
                "completed_count": {
                    "type": "integer"
                },
                "possible_to_reward": {
                    "type": "string"
                },
                "quests": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.QuestView"
                    }
                }
            }
        },
        "models.GetWatchlistTokensResp": {
            "type": "object",
            "properties": {
                "tokens": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.WatchlistToken"
                    }
                }
            }
        },
        "models.HOTUser": {
            "type": "object",
            "properties": {
                "eligible": {
                    "type": "boolean"
                },
                "telegram_id": {
                    "type": "integer"
                },
                "user_id": {
                    "type": "integer"
                }
            }
        },
        "models.HTTPError": {
            "type": "object",
            "properties": {
                "error": {
                    "type": "string",
                    "example": "status bad request"
                }
            }
        },
        "models.LeaderboardItem": {
            "type": "object",
            "properties": {
                "avatar_image": {
                    "type": "string"
                },
                "name": {
                    "type": "string"
                },
                "rank": {
                    "type": "integer"
                },
                "title": {
                    "type": "string"
                },
                "user_id": {
                    "type": "integer"
                },
                "value": {
                    "type": "string"
                }
            }
        },
        "models.LeaderboardResponse": {
            "type": "object",
            "properties": {
                "leaderboard": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.LeaderboardItem"
                    }
                },
                "user": {
                    "$ref": "#/definitions/models.LeaderboardItem"
                }
            }
        },
        "models.LeaderboardTitleItem": {
            "type": "object",
            "properties": {
                "metric_id": {
                    "type": "integer"
                },
                "rank": {
                    "type": "integer"
                },
                "title": {
                    "type": "string"
                },
                "value": {
                    "type": "string"
                }
            }
        },
        "models.LeaderboardTitlesResponse": {
            "type": "object",
            "properties": {
                "last_week_points_earned": {
                    "type": "string"
                },
                "titles": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.LeaderboardTitleItem"
                    }
                }
            }
        },
        "models.MatchInfo": {
            "type": "object",
            "properties": {
                "amount": {
                    "type": "string"
                },
                "buy_order_id": {
                    "type": "integer"
                },
                "buyer_id": {
                    "type": "integer"
                },
                "buyer_liquidity_source": {
                    "type": "string"
                },
                "buyer_liquidity_type": {
                    "type": "string"
                },
                "custody_wallet_id": {
                    "type": "integer"
                },
                "date": {
                    "type": "integer"
                },
                "error_code": {
                    "type": "string"
                },
                "error_message": {
                    "type": "string"
                },
                "external_order_id": {
                    "type": "string"
                },
                "fill_amount": {
                    "type": "string"
                },
                "fill_value": {
                    "type": "string"
                },
                "id": {
                    "type": "integer"
                },
                "order_side": {
                    "type": "string"
                },
                "pair_slug": {
                    "type": "string"
                },
                "price": {
                    "type": "string"
                },
                "sell_order_id": {
                    "type": "integer"
                },
                "seller_id": {
                    "type": "integer"
                },
                "seller_liquidity_source": {
                    "type": "string"
                },
                "seller_liquidity_type": {
                    "type": "string"
                },
                "status": {
                    "type": "string"
                },
                "taker_price": {
                    "type": "string"
                },
                "tx_hash": {
                    "type": "string"
                },
                "value": {
                    "type": "string"
                }
            }
        },
        "models.NetworkByToken": {
            "type": "object",
            "properties": {
                "available_liquidity": {
                    "type": "string"
                },
                "chain_id": {
                    "type": "integer"
                },
                "confirmation_blocks": {
                    "type": "integer"
                },
                "description": {
                    "type": "string"
                },
                "is_cex": {
                    "type": "boolean"
                },
                "is_testnet": {
                    "type": "boolean"
                },
                "min_deposit_usd": {
                    "type": "number"
                },
                "min_withdraw_usd": {
                    "type": "number"
                },
                "name": {
                    "type": "string"
                },
                "processing_time_seconds": {
                    "type": "integer"
                },
                "token_min_deposit": {
                    "type": "number"
                },
                "token_min_withdraw": {
                    "type": "number"
                },
                "token_standard": {
                    "type": "string"
                },
                "withdraw_fee": {
                    "type": "number"
                }
            }
        },
        "models.OauthResponse": {
            "type": "object",
            "properties": {
                "redirect_url": {
                    "type": "string"
                }
            }
        },
        "models.OrderInfo": {
            "type": "object",
            "properties": {
                "cancel_amount": {
                    "type": "string"
                },
                "client_order_id": {
                    "type": "string"
                },
                "closed_at": {
                    "type": "integer"
                },
                "created_at": {
                    "type": "integer"
                },
                "filled_amount": {
                    "type": "string"
                },
                "filled_price": {
                    "type": "string"
                },
                "filled_value": {
                    "type": "string"
                },
                "id": {
                    "type": "integer"
                },
                "order_type": {
                    "type": "string"
                },
                "pair_slug": {
                    "type": "string"
                },
                "price": {
                    "type": "string"
                },
                "quantity": {
                    "type": "string"
                },
                "quote_quantity": {
                    "type": "string"
                },
                "side": {
                    "type": "string"
                },
                "status": {
                    "type": "string"
                },
                "time_in_force": {
                    "type": "string"
                },
                "unfilled_amount": {
                    "type": "string"
                },
                "updated_at": {
                    "type": "integer"
                },
                "user_id": {
                    "type": "integer"
                },
                "wallet_type": {
                    "type": "integer"
                }
            }
        },
        "models.OrdersRequest": {
            "type": "object",
            "properties": {
                "create_date_from": {
                    "type": "integer"
                },
                "create_date_to": {
                    "type": "integer"
                },
                "filled_amount_from": {
                    "type": "string"
                },
                "filled_amount_to": {
                    "type": "string"
                },
                "filled_value_from": {
                    "type": "string"
                },
                "filled_value_to": {
                    "type": "string"
                },
                "limit": {
                    "type": "integer"
                },
                "quantity_from": {
                    "type": "string"
                },
                "quantity_to": {
                    "type": "string"
                },
                "quote_quantity_from": {
                    "type": "string"
                },
                "quote_quantity_to": {
                    "type": "string"
                },
                "update_date_from": {
                    "type": "integer"
                },
                "update_date_to": {
                    "type": "integer"
                },
                "user_id": {
                    "type": "integer"
                }
            }
        },
        "models.PairInfo": {
            "type": "object",
            "properties": {
                "base": {
                    "$ref": "#/definitions/models.SwapTokenInfo"
                },
                "pair_id": {
                    "type": "integer"
                },
                "pair_name": {
                    "type": "string"
                },
                "pair_price": {
                    "type": "string"
                },
                "pair_price_change_1h": {
                    "type": "string"
                },
                "quote": {
                    "$ref": "#/definitions/models.SwapTokenInfo"
                }
            }
        },
        "models.PriceInfo": {
            "type": "object",
            "properties": {
                "percent_change_24h": {
                    "type": "number"
                },
                "price": {
                    "type": "number"
                }
            }
        },
        "models.PricedToken": {
            "type": "object",
            "properties": {
                "price_usd": {
                    "type": "string"
                },
                "token": {
                    "$ref": "#/definitions/models.RankedToken"
                }
            }
        },
        "models.PrivateAssetChartPrice": {
            "type": "object",
            "properties": {
                "chard_data": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.ChartEntry"
                    }
                },
                "favorite": {
                    "type": "boolean"
                },
                "price_change": {
                    "type": "string"
                },
                "price_change_percent": {
                    "type": "string"
                },
                "rank": {
                    "description": "cmc rank",
                    "type": "integer"
                },
                "token_id": {
                    "type": "integer"
                },
                "trusted": {
                    "type": "boolean"
                }
            }
        },
        "models.Profile": {
            "type": "object",
            "properties": {
                "avatar_image": {
                    "type": "string"
                },
                "background_image": {
                    "type": "string"
                },
                "claim_amount": {
                    "type": "string"
                },
                "claim_fee_percent": {
                    "type": "string"
                },
                "double_points_timestamp": {
                    "type": "integer"
                },
                "email": {
                    "type": "string"
                },
                "enabled_2fa_types": {
                    "type": "array",
                    "items": {
                        "type": "string"
                    }
                },
                "fees_saving_usd": {
                    "type": "number"
                },
                "github_profile": {
                    "type": "string"
                },
                "id": {
                    "type": "integer"
                },
                "invite_code": {
                    "type": "string"
                },
                "kyc_status": {
                    "type": "integer"
                },
                "min_claim_value_usd": {
                    "type": "string"
                },
                "nickname": {
                    "type": "string"
                },
                "public_info": {
                    "type": "string"
                },
                "rank": {
                    "type": "integer"
                },
                "referral_all_time_earnings": {
                    "type": "string"
                },
                "referral_level": {
                    "type": "integer"
                },
                "swap_fee_percent": {
                    "type": "string"
                },
                "telegram_profile": {
                    "type": "string"
                },
                "total_claim_count": {
                    "type": "integer"
                },
                "total_free_claims": {
                    "type": "integer"
                },
                "twitter_profile": {
                    "type": "string"
                },
                "two_fa_enabled": {
                    "type": "boolean"
                }
            }
        },
        "models.ProfileBanner": {
            "type": "object",
            "properties": {
                "description": {
                    "type": "string"
                },
                "id": {
                    "type": "integer"
                },
                "image_url": {
                    "type": "string"
                },
                "name": {
                    "type": "string"
                }
            }
        },
        "models.QuestView": {
            "type": "object",
            "properties": {
                "claimed_at": {
                    "type": "integer"
                },
                "completed_at": {
                    "type": "integer"
                },
                "id": {
                    "type": "integer"
                },
                "reward": {
                    "type": "string"
                },
                "status": {
                    "type": "string"
                }
            }
        },
        "models.RankedToken": {
            "type": "object",
            "properties": {
                "address": {
                    "type": "string"
                },
                "cmc_rank": {
                    "type": "integer"
                },
                "name": {
                    "type": "string"
                },
                "network": {
                    "type": "string"
                },
                "popular": {
                    "type": "boolean"
                },
                "precision": {
                    "type": "integer"
                },
                "slug": {
                    "type": "string"
                },
                "symbol": {
                    "type": "string"
                }
            }
        },
        "models.RefereesRequestV1": {
            "type": "object",
            "properties": {
                "active_referrals": {
                    "type": "boolean"
                },
                "level": {
                    "type": "integer"
                },
                "limit": {
                    "type": "integer"
                },
                "offset": {
                    "type": "integer"
                },
                "sort_column": {
                    "type": "string"
                },
                "sort_direction": {
                    "type": "string"
                }
            }
        },
        "models.RefereesRequestV2": {
            "type": "object",
            "properties": {
                "active_referrals": {
                    "type": "boolean"
                },
                "date_from": {
                    "type": "integer"
                },
                "date_to": {
                    "type": "integer"
                },
                "level": {
                    "type": "integer"
                },
                "limit": {
                    "type": "integer"
                },
                "max_earning": {
                    "type": "number"
                },
                "max_invites": {
                    "type": "integer"
                },
                "min_earning": {
                    "type": "number"
                },
                "min_invites": {
                    "type": "integer"
                },
                "offset": {
                    "type": "integer"
                },
                "referee_filter": {
                    "type": "string"
                },
                "sort_column": {
                    "type": "string"
                },
                "sort_direction": {
                    "type": "string"
                }
            }
        },
        "models.RefereesResponse": {
            "type": "object",
            "properties": {
                "data": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.Referral"
                    }
                },
                "total_referrals": {
                    "type": "integer"
                }
            }
        },
        "models.Referral": {
            "type": "object",
            "properties": {
                "active_referral": {
                    "type": "boolean"
                },
                "amount": {
                    "type": "string"
                },
                "avatar_image": {
                    "type": "string"
                },
                "email": {
                    "type": "string"
                },
                "id": {
                    "type": "integer"
                },
                "invitees": {
                    "type": "integer"
                },
                "join_timestamp": {
                    "type": "integer"
                },
                "last_trade_timestamp": {
                    "type": "integer"
                },
                "nickname": {
                    "type": "string"
                },
                "referral_level": {
                    "type": "integer"
                },
                "referrals_level_2": {
                    "type": "integer"
                },
                "referrals_level_3": {
                    "type": "integer"
                },
                "telegram_profile": {
                    "type": "string"
                },
                "twitter_profile": {
                    "type": "string"
                }
            }
        },
        "models.ReferralFeeData": {
            "type": "object",
            "properties": {
                "claimed_at": {
                    "type": "integer"
                },
                "currency": {
                    "type": "string"
                },
                "date": {
                    "description": "Unix timestamp",
                    "type": "integer"
                },
                "fee_value_usd": {
                    "type": "string"
                },
                "is_claimed": {
                    "type": "boolean"
                },
                "operation_id": {
                    "type": "integer"
                },
                "operation_type": {
                    "type": "string"
                },
                "referee_id": {
                    "type": "integer"
                },
                "referral_fee_amount": {
                    "type": "string"
                },
                "referrer_id": {
                    "type": "integer"
                }
            }
        },
        "models.ReferralStatsResponse": {
            "type": "object",
            "properties": {
                "level1": {
                    "$ref": "#/definitions/models.ReferralsStats"
                },
                "level2": {
                    "$ref": "#/definitions/models.ReferralsStats"
                },
                "level3": {
                    "$ref": "#/definitions/models.ReferralsStats"
                }
            }
        },
        "models.ReferralsStats": {
            "type": "object",
            "properties": {
                "claimed": {
                    "type": "string"
                },
                "points": {
                    "type": "string"
                },
                "profit": {
                    "type": "string"
                },
                "referral_all_time_earnings": {
                    "type": "string"
                },
                "referral_level": {
                    "type": "integer"
                },
                "referrals": {
                    "type": "integer"
                }
            }
        },
        "models.RemoveVerificationRequest": {
            "type": "object",
            "properties": {
                "code": {
                    "description": "verification code",
                    "type": "string"
                },
                "type": {
                    "description": "email_code|authenticator_app|pin_code",
                    "type": "string"
                }
            }
        },
        "models.ResetPasswordConfirmRequest": {
            "type": "object",
            "properties": {
                "email": {
                    "type": "string"
                },
                "password": {
                    "type": "string"
                }
            }
        },
        "models.RouteEntry": {
            "type": "object",
            "properties": {
                "compare": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.CompareInfo"
                    }
                },
                "dest_token_slug": {
                    "type": "string"
                },
                "dest_token_symbol": {
                    "type": "string"
                },
                "pair_id": {
                    "type": "integer"
                },
                "pair_slug": {
                    "type": "string"
                },
                "price_impact": {
                    "type": "string"
                },
                "side": {
                    "type": "integer"
                },
                "source": {
                    "type": "object",
                    "additionalProperties": {
                        "$ref": "#/definitions/models.SourceInfo"
                    }
                },
                "source_token_slug": {
                    "type": "string"
                },
                "source_token_symbol": {
                    "type": "string"
                },
                "unfilled_amount": {
                    "type": "string"
                }
            }
        },
        "models.RouteResponse": {
            "type": "object",
            "properties": {
                "route": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.RouteEntry"
                    }
                },
                "route_estimate": {
                    "type": "string"
                },
                "route_price": {
                    "type": "string"
                }
            }
        },
        "models.SessionResponse": {
            "type": "object",
            "properties": {
                "access_token": {
                    "type": "string"
                },
                "refresh_token": {
                    "type": "string"
                }
            }
        },
        "models.SetDoublePointsRequest": {
            "type": "object",
            "properties": {
                "timestamp": {
                    "type": "integer"
                }
            }
        },
        "models.SourceInfo": {
            "type": "object",
            "properties": {
                "dest_amount": {
                    "type": "string"
                },
                "liquidity_type": {
                    "type": "integer"
                },
                "network_fee_usd": {
                    "type": "string"
                },
                "provider_fee_usd": {
                    "type": "string"
                },
                "source_amount": {
                    "type": "string"
                }
            }
        },
        "models.SwapRequest": {
            "type": "object",
            "required": [
                "amountA",
                "slugA",
                "slugB",
                "tokenA",
                "tokenB"
            ],
            "properties": {
                "amountA": {
                    "type": "string"
                },
                "amountB": {
                    "type": "string"
                },
                "compare": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.CompareInfo"
                    }
                },
                "route": {
                    "type": "string"
                },
                "slugA": {
                    "type": "string"
                },
                "slugB": {
                    "type": "string"
                },
                "tokenA": {
                    "type": "string"
                },
                "tokenB": {
                    "type": "string"
                }
            }
        },
        "models.SwapTokenInfo": {
            "type": "object",
            "properties": {
                "address": {
                    "type": "string"
                },
                "created_at": {
                    "type": "integer"
                },
                "dex_only": {
                    "type": "boolean"
                },
                "factory": {
                    "type": "string"
                },
                "hot": {
                    "type": "boolean"
                },
                "id": {
                    "type": "integer"
                },
                "imported": {
                    "type": "boolean"
                },
                "liquidity": {
                    "type": "string"
                },
                "market_cap": {
                    "type": "string"
                },
                "name": {
                    "type": "string"
                },
                "network": {
                    "type": "string"
                },
                "network_currency_id": {
                    "type": "integer"
                },
                "precision": {
                    "type": "integer"
                },
                "price_change_1h": {
                    "type": "string"
                },
                "price_change_24h": {
                    "type": "string"
                },
                "price_usd": {
                    "type": "string"
                },
                "rank": {
                    "type": "integer"
                },
                "slug": {
                    "type": "string"
                },
                "symbol": {
                    "type": "string"
                },
                "trusted": {
                    "type": "boolean"
                },
                "volume_24h": {
                    "type": "string"
                }
            }
        },
        "models.SwapTokenResponse": {
            "type": "object",
            "properties": {
                "hot": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.SwapTokenInfo"
                    }
                },
                "trusted": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.SwapTokenInfo"
                    }
                },
                "unknown": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.SwapTokenInfo"
                    }
                }
            }
        },
        "models.Token": {
            "type": "object",
            "properties": {
                "address": {
                    "type": "string"
                },
                "name": {
                    "type": "string"
                },
                "network": {
                    "type": "string"
                },
                "popular": {
                    "type": "boolean"
                },
                "precision": {
                    "type": "integer"
                },
                "slug": {
                    "type": "string"
                },
                "symbol": {
                    "type": "string"
                }
            }
        },
        "models.TokenImportRequest": {
            "type": "object",
            "properties": {
                "address": {
                    "type": "string"
                },
                "factory": {
                    "type": "string"
                },
                "network": {
                    "type": "string"
                },
                "user_id": {
                    "type": "integer"
                }
            }
        },
        "models.TokenPrice": {
            "type": "object",
            "properties": {
                "price_change_1h": {
                    "type": "string"
                },
                "price_usd": {
                    "type": "string"
                }
            }
        },
        "models.TokensSearchRequest": {
            "type": "object",
            "properties": {
                "limit": {
                    "type": "integer"
                },
                "network_token_id": {
                    "type": "integer"
                },
                "offset": {
                    "type": "integer"
                },
                "search": {
                    "type": "string"
                },
                "sort_column": {
                    "description": "symbol / price_usd / price_change_24h",
                    "type": "string"
                },
                "sort_direction": {
                    "description": "asc / desc",
                    "type": "string"
                },
                "user_id": {
                    "type": "integer"
                }
            }
        },
        "models.TokensSearchResponse": {
            "type": "object",
            "properties": {
                "dex_only": {
                    "type": "boolean"
                },
                "pairs": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.PairInfo"
                    }
                },
                "tokens": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.SwapTokenInfo"
                    }
                },
                "tokens_total_count": {
                    "type": "integer"
                }
            }
        },
        "models.TonProofDomain": {
            "type": "object",
            "properties": {
                "lengthBytes": {
                    "type": "integer"
                },
                "value": {
                    "type": "string"
                }
            }
        },
        "models.Trade": {
            "type": "object",
            "properties": {
                "destination_amount": {
                    "type": "string"
                },
                "destination_token": {
                    "type": "string"
                },
                "destination_value_usd": {
                    "type": "string"
                },
                "id": {
                    "type": "integer"
                },
                "liquidity_source": {
                    "type": "integer"
                },
                "network": {
                    "type": "string"
                },
                "network_fee_usd": {
                    "type": "string"
                },
                "order_amount": {
                    "type": "string"
                },
                "order_side": {
                    "type": "string"
                },
                "order_value": {
                    "type": "string"
                },
                "provider_fee_usd": {
                    "type": "string"
                },
                "source_amount": {
                    "type": "string"
                },
                "source_token": {
                    "type": "string"
                },
                "source_value_usd": {
                    "type": "string"
                },
                "status": {
                    "type": "string"
                },
                "timestamp": {
                    "type": "integer"
                },
                "tx_hash": {
                    "type": "string"
                }
            }
        },
        "models.TradingPower": {
            "type": "object",
            "properties": {
                "available_trading_power": {
                    "type": "string"
                },
                "total_trading_power": {
                    "type": "string"
                }
            }
        },
        "models.Transaction": {
            "type": "object",
            "properties": {
                "compare": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.CompareInfo"
                    }
                },
                "completed_at": {
                    "type": "integer"
                },
                "created_at": {
                    "type": "integer"
                },
                "destination_amount": {
                    "type": "string"
                },
                "destination_token": {
                    "type": "string"
                },
                "destination_wallet_address": {
                    "type": "string"
                },
                "fee_amount": {
                    "type": "string"
                },
                "group_id": {
                    "type": "string"
                },
                "id": {
                    "type": "string"
                },
                "is_dest_imported": {
                    "type": "boolean"
                },
                "is_processing": {
                    "type": "boolean"
                },
                "is_source_imported": {
                    "type": "boolean"
                },
                "network": {
                    "type": "string"
                },
                "route": {
                    "type": "string"
                },
                "source_amount": {
                    "type": "string"
                },
                "source_token": {
                    "type": "string"
                },
                "status": {
                    "$ref": "#/definitions/models.TransactionStatus"
                },
                "transaction_type": {
                    "$ref": "#/definitions/models.TransactionType"
                },
                "tx_hash": {
                    "type": "string"
                },
                "value_usd": {
                    "type": "string"
                }
            }
        },
        "models.TransactionStatus": {
            "type": "string",
            "enum": [
                "undefined",
                "new",
                "pending",
                "completed",
                "failed",
                "open",
                "canceled",
                "partial_canceled",
                "partial_filled",
                "filled",
                "expired",
                "in_process",
                "manual_execution"
            ],
            "x-enum-varnames": [
                "StatusUndefined",
                "StatusNew",
                "StatusPending",
                "StatusCompleted",
                "StatusFailed",
                "StatusOpen",
                "StatusCanceled",
                "StatusPartialCanceled",
                "StatusPartialFilled",
                "StatusFilled",
                "StatusExpired",
                "StatusInProcess",
                "StatusManualExecution"
            ]
        },
        "models.TransactionStatusResponse": {
            "type": "object",
            "properties": {
                "status": {
                    "$ref": "#/definitions/models.TransactionStatus"
                },
                "tx_hash": {
                    "type": "string"
                }
            }
        },
        "models.TransactionType": {
            "type": "string",
            "enum": [
                "undefined",
                "deposit",
                "withdraw",
                "swap",
                "claim"
            ],
            "x-enum-varnames": [
                "TxUndefined",
                "Deposit",
                "Withdraw",
                "Swap",
                "ClaimReferralRewards"
            ]
        },
        "models.TransactionsResponse": {
            "type": "object",
            "properties": {
                "total_count": {
                    "type": "integer"
                },
                "transactions": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.Transaction"
                    }
                }
            }
        },
        "models.UpdateEmailRequest": {
            "type": "object",
            "properties": {
                "new_code": {
                    "type": "string"
                },
                "new_email": {
                    "type": "string"
                },
                "old_code": {
                    "type": "string"
                }
            }
        },
        "models.UpdateProfileRequest": {
            "type": "object",
            "properties": {
                "avatar_image": {
                    "type": "string"
                },
                "background_image": {
                    "type": "string"
                },
                "current_avatar_image": {
                    "type": "string"
                },
                "current_background_image": {
                    "type": "string"
                },
                "email": {
                    "type": "string"
                },
                "name": {
                    "type": "string"
                },
                "telegram_profile": {
                    "type": "string"
                },
                "twitter_profile": {
                    "type": "string"
                }
            }
        },
        "models.UpdateWatchlistTokensReq": {
            "type": "object",
            "properties": {
                "deleted_network_tokens": {
                    "type": "array",
                    "items": {
                        "type": "integer"
                    }
                },
                "deleted_tokens": {
                    "type": "array",
                    "items": {
                        "type": "integer"
                    }
                },
                "reordered_tokens": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.WatchlistReorderToken"
                    }
                }
            }
        },
        "models.User": {
            "type": "object",
            "properties": {
                "avatar_image": {
                    "type": "string"
                },
                "background_image": {
                    "type": "string"
                },
                "email": {
                    "type": "string"
                },
                "enabled_verification_methods": {
                    "type": "array",
                    "items": {
                        "type": "string"
                    }
                },
                "id": {
                    "type": "integer"
                },
                "kyc_status": {
                    "type": "integer"
                },
                "nickname": {
                    "type": "string"
                },
                "rank": {
                    "type": "integer"
                },
                "referral_code": {
                    "type": "string"
                },
                "token_type": {
                    "$ref": "#/definitions/model.TokenType"
                },
                "two_fa_enabled": {
                    "type": "boolean"
                }
            }
        },
        "models.UserAssetChart": {
            "type": "object",
            "properties": {
                "chard_data": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.AssetChartEntry"
                    }
                },
                "pnl_percent": {
                    "type": "string"
                },
                "pnl_usd": {
                    "type": "string"
                }
            }
        },
        "models.UserAssetSummary": {
            "type": "object",
            "properties": {
                "favorite": {
                    "type": "boolean"
                },
                "first_purchase_date": {
                    "type": "integer"
                },
                "first_purchase_price": {
                    "type": "string"
                },
                "recent_transactions": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.Transaction"
                    }
                },
                "total_balance": {
                    "type": "string"
                },
                "total_balance_usd": {
                    "type": "string"
                },
                "total_saved": {
                    "type": "string"
                }
            }
        },
        "models.UserPoints": {
            "type": "object",
            "properties": {
                "campaign_start_date": {
                    "type": "string"
                },
                "is_last_week": {
                    "type": "boolean"
                },
                "last_week_amount": {
                    "type": "string"
                },
                "total_amount": {
                    "type": "string"
                },
                "week_number": {
                    "type": "integer"
                }
            }
        },
        "models.UserProfileChart": {
            "type": "object",
            "properties": {
                "chard_data": {
                    "type": "array",
                    "items": {
                        "$ref": "#/definitions/models.ChartEntry"
                    }
                },
                "total_deposit_usd": {
                    "type": "string"
                },
                "total_savings_usd": {
                    "type": "string"
                },
                "total_withdraw_usd": {
                    "type": "string"
                }
            }
        },
        "models.UserSavings": {
            "type": "object",
            "properties": {
                "all_time_saved_usd": {
                    "type": "string"
                },
                "today_saved_usd": {
                    "type": "string"
                }
            }
        },
        "models.VipInfo": {
            "type": "object",
            "properties": {
                "current_vip_level_amount": {
                    "type": "string"
                },
                "fees_saving_percent": {
                    "type": "string"
                },
                "next_vip_level_amount": {
                    "type": "string"
                },
                "vip_level": {
                    "type": "integer"
                }
            }
        },
        "models.WalletPayload": {
            "type": "object",
            "properties": {
                "chainId": {
                    "type": "integer"
                },
                "comment": {
                    "type": "string"
                },
                "device": {
                    "type": "string"
                },
                "domain": {
                    "$ref": "#/definitions/models.TonProofDomain"
                },
                "expired_at": {
                    "type": "string"
                },
                "ip_restricted": {
                    "type": "boolean"
                },
                "network": {
                    "type": "string"
                },
                "timestamp": {
                    "type": "integer"
                },
                "tonProofPayload": {
                    "type": "string"
                },
                "tonProofStateInit": {
                    "type": "string"
                },
                "tonPubKey": {
                    "type": "string"
                },
                "wallet": {
                    "type": "string"
                }
            }
        },
        "models.WalletResponse": {
            "type": "object",
            "properties": {
                "address": {
                    "type": "string"
                }
            }
        },
        "models.WatchlistReorderToken": {
            "type": "object",
            "properties": {
                "currency_id": {
                    "type": "integer"
                },
                "network_currency_id": {
                    "type": "integer"
                },
                "position": {
                    "type": "integer"
                }
            }
        },
        "models.WatchlistToken": {
            "type": "object",
            "properties": {
                "hot": {
                    "type": "boolean"
                },
                "id": {
                    "type": "integer"
                },
                "market_cap": {
                    "type": "string"
                },
                "name": {
                    "type": "string"
                },
                "network_currency_id": {
                    "type": "integer"
                },
                "position": {
                    "type": "integer"
                },
                "precision": {
                    "type": "integer"
                },
                "price_change_1h": {
                    "type": "string"
                },
                "price_change_24h": {
                    "type": "string"
                },
                "price_usd": {
                    "type": "string"
                },
                "rank": {
                    "type": "integer"
                },
                "slug": {
                    "type": "string"
                },
                "symbol": {
                    "type": "string"
                },
                "trusted": {
                    "type": "boolean"
                }
            }
        },
        "models.WelcomeRequest": {
            "type": "object",
            "properties": {
                "chat_id": {
                    "type": "integer"
                },
                "message": {
                    "type": "string"
                },
                "user_id": {
                    "type": "integer"
                },
                "user_name": {
                    "type": "string"
                }
            }
        },
        "models.WithdrawRequest": {
            "type": "object",
            "properties": {
                "amount": {
                    "type": "string"
                },
                "destination_address": {
                    "type": "string"
                },
                "network": {
                    "type": "string"
                },
                "token": {
                    "type": "string"
                }
            }
        }
    }
}