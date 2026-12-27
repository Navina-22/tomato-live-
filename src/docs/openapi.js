
const openapiSpec = {
    openapi: "3.0.0",

    info: {
        title: "Tomato Live API",
        version: "1.0.0",
        description:
            "Food delivery dispatch, rider tracking, payment processing and customer support API."
    },

    servers: [
        {
            url: "http://localhost:5000",
            description: "Local development server"
        }
    ],

    components: {
        securitySchemes: {
            BearerAuth: {
                type: "http",
                scheme: "bearer",
                bearerFormat: "JWT"
            }
        },

        schemas: {
            Error: {
                type: "object",
                properties: {
                    success: {
                        type: "boolean",
                        example: false
                    },
                    message: {
                        type: "string",
                        example: "Something went wrong"
                    }
                }
            },

            EvalActorsRequest: {
                type: "object",
                required: ["riders", "restaurants", "customers", "near"],
                properties: {
                    riders: {
                        type: "integer",
                        example: 3
                    },
                    restaurants: {
                        type: "integer",
                        example: 2
                    },
                    customers: {
                        type: "integer",
                        example: 4
                    },
                    near: {
                        type: "object",
                        required: ["lat", "lng"],
                        properties: {
                            lat: {
                                type: "number",
                                example: 13.0827
                            },
                            lng: {
                                type: "number",
                                example: 80.2707
                            }
                        }
                    },
                    rider_capacity: {
                        type: "integer",
                        example: 2
                    }
                }
            },

            SupportRequest: {
                type: "object",
                required: ["order_id", "question"],
                properties: {
                    order_id: {
                        type: "string",
                        example: "2ed38194-c4b1-4f59-bd40-18b0ae02d72c"
                    },
                    question: {
                        type: "string",
                        example: "Where is my order?"
                    }
                }
            },

            LocationRequest: {
                type: "object",
                required: ["latitude", "longitude"],
                properties: {
                    latitude: {
                        type: "number",
                        example: 13.084
                    },
                    longitude: {
                        type: "number",
                        example: 80.272
                    }
                }
            },

            StatusRequest: {
                type: "object",
                required: ["status"],
                properties: {
                    status: {
                        type: "string",
                        enum: [
                            "ACCEPTED",
                            "READY",
                            "PICKED_UP",
                            "DELIVERED",
                            "CANCELLED"
                        ],
                        example: "READY"
                    }
                }
            }
        }
    },

    security: [
        {
            BearerAuth: []
        }
    ],

    paths: {
        "/": {
            get: {
                tags: ["Health"],
                summary: "Check API health",
                security: [],
                responses: {
                    "200": {
                        description: "API is running"
                    }
                }
            }
        },

        "/api/auth/register": {
            post: {
                tags: ["Authentication"],
                summary: "Register a new user",
                security: [],
                responses: {
                    "201": {
                        description: "User registered successfully"
                    },
                    "400": {
                        description: "Invalid registration details"
                    }
                }
            }
        },

        "/api/auth/login": {
            post: {
                tags: ["Authentication"],
                summary: "Login and receive JWT token",
                security: [],
                responses: {
                    "200": {
                        description: "Login successful"
                    },
                    "401": {
                        description: "Invalid credentials"
                    }
                }
            }
        },

        "/api/eval/actors": {
            post: {
                tags: ["Evaluation"],
                summary: "Create evaluation actors",
                security: [],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                $ref: "#/components/schemas/EvalActorsRequest"
                            }
                        }
                    }
                },
                responses: {
                    "201": {
                        description: "Evaluation actors created"
                    },
                    "400": {
                        description: "Invalid actor details"
                    },
                    "403": {
                        description: "Evaluation endpoint disabled"
                    }
                }
            }
        },

        "/api/orders": {
            post: {
                tags: ["Orders"],
                summary: "Create a new food order",
                parameters: [
                    {
                        name: "Idempotency-Key",
                        in: "header",
                        required: true,
                        schema: {
                            type: "string"
                        }
                    }
                ],
                responses: {
                    "201": {
                        description: "Order created successfully"
                    },
                    "400": {
                        description: "Invalid order details"
                    }
                }
            }
        },

        "/api/orders/{id}": {
            get: {
                tags: ["Orders"],
                summary: "Get order details",
                parameters: [
                    {
                        name: "id",
                        in: "path",
                        required: true,
                        schema: {
                            type: "string"
                        }
                    }
                ],
                responses: {
                    "200": {
                        description: "Order details retrieved"
                    },
                    "404": {
                        description: "Order not found"
                    }
                }
            }
        },

        "/api/orders/{id}/status": {
            post: {
                tags: ["Orders"],
                summary: "Update order status",
                parameters: [
                    {
                        name: "id",
                        in: "path",
                        required: true,
                        schema: {
                            type: "string"
                        }
                    }
                ],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                $ref: "#/components/schemas/StatusRequest"
                            }
                        }
                    }
                },
                responses: {
                    "200": {
                        description: "Order status updated"
                    },
                    "400": {
                        description: "Invalid status transition"
                    }
                }
            }
        },

        "/api/orders/{id}/track": {
            get: {
                tags: ["Tracking"],
                summary: "Track an order using Server-Sent Events",
                description:
                    "Opens a live text/event-stream connection for order updates.",
                parameters: [
                    {
                        name: "id",
                        in: "path",
                        required: true,
                        schema: {
                            type: "string"
                        }
                    }
                ],
                responses: {
                    "200": {
                        description: "Live tracking stream",
                        content: {
                            "text/event-stream": {
                                schema: {
                                    type: "string"
                                }
                            }
                        }
                    }
                }
            }
        },

        "/api/riders/{id}/location": {
            post: {
                tags: ["Riders"],
                summary: "Update rider GPS location",
                parameters: [
                    {
                        name: "id",
                        in: "path",
                        required: true,
                        schema: {
                            type: "string"
                        }
                    }
                ],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                $ref: "#/components/schemas/LocationRequest"
                            }
                        }
                    }
                },
                responses: {
                    "200": {
                        description: "Rider location updated"
                    }
                }
            }
        },

        "/api/riders/{id}/offers": {
            get: {
                tags: ["Riders"],
                summary: "Get available delivery offers",
                parameters: [
                    {
                        name: "id",
                        in: "path",
                        required: true,
                        schema: {
                            type: "string"
                        }
                    }
                ],
                responses: {
                    "200": {
                        description: "Rider offers retrieved"
                    }
                }
            }
        },

        "/api/riders/{id}/offers/{offerId}/accept": {
            post: {
                tags: ["Riders"],
                summary: "Accept a delivery offer",
                parameters: [
                    {
                        name: "id",
                        in: "path",
                        required: true,
                        schema: {
                            type: "string"
                        }
                    },
                    {
                        name: "offerId",
                        in: "path",
                        required: true,
                        schema: {
                            type: "string"
                        }
                    }
                ],
                responses: {
                    "200": {
                        description: "Delivery offer accepted"
                    }
                }
            }
        },

        "/api/payments/webhook": {
            post: {
                tags: ["Payments"],
                summary: "Process signed payment webhook",
                security: [],
                parameters: [
                    {
                        name: "X-Signature",
                        in: "header",
                        required: true,
                        schema: {
                            type: "string"
                        }
                    }
                ],
                responses: {
                    "200": {
                        description: "Payment webhook processed"
                    },
                    "400": {
                        description: "Invalid signature or payload"
                    }
                }
            }
        },

        "/api/support/ask": {
            post: {
                tags: ["Customer Support"],
                summary: "Ask a question about an order",
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                $ref: "#/components/schemas/SupportRequest"
                            }
                        }
                    }
                },
                responses: {
                    "200": {
                        description: "Support answer generated from order data"
                    },
                    "403": {
                        description: "Not authorized to access this order"
                    },
                    "404": {
                        description: "Order not found"
                    }
                }
            }
        }
    }
};

module.exports = openapiSpec;
