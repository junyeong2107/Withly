package com.withly;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class WithlyApplication {
    @org.springframework.context.annotation.Bean
    org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer strictStrings() {
        return builder -> builder.postConfigurer(mapper -> {
            var config = mapper.coercionConfigFor(String.class);
            for (var shape : java.util.List.of("Integer","Boolean","Float")) {
                config.setCoercion(com.fasterxml.jackson.databind.cfg.CoercionInputShape.valueOf(shape),
                        com.fasterxml.jackson.databind.cfg.CoercionAction.Fail);
            }
        });
    }

    public static void main(String[] args) {
        SpringApplication.run(WithlyApplication.class, args);
    }
}
