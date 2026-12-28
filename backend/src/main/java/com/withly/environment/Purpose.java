package com.withly.environment;

import jakarta.persistence.*;

@Entity
class Purpose {
    @Id String id;
    String workspaceId;
    String name;

    String name(){return name;}
}
