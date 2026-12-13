
cmake_minimum_required(VERSION 3.20)

project(AusbildungMatcher LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

find_package(nlohmann_json CONFIG REQUIRED)

add_executable(matcher main.cpp)

target_link_libraries(matcher PRIVATE nlohmann_json::nlohmann_json)
